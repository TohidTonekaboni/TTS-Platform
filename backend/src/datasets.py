import logging
import os
import random
from contextlib import contextmanager
from datetime import datetime
from functools import lru_cache
from io import BytesIO
from typing import Literal
from uuid import UUID, uuid4

import psycopg
from fastapi import APIRouter, BackgroundTasks, HTTPException, Response
from minio import Minio
from minio.error import S3Error
from psycopg import sql
from psycopg.rows import dict_row
from pydantic import BaseModel, ConfigDict, Field

from .models import gemini

router = APIRouter(prefix="/tts/datasets", tags=["Datasets"])
log = logging.getLogger("tts.datasets")


class CreateDataset(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    name: str = Field(min_length=1, max_length=120, pattern=r"^[^\x00]+$")


DATASET_VOICES = ("Zephyr", "Charon", "Achird", "Iapetus", "Sulafat", "Kore")


class AddSample(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    request_id: UUID
    text: str = Field(min_length=1, max_length=2000, pattern=r"^[^\x00]+$")


class Dataset(BaseModel):
    id: UUID
    name: str
    created_at: datetime
    deleting: bool
    sample_count: int = 0
    ready_count: int = 0
    generating_count: int = 0
    duration_seconds: float = 0
    recorded_voices: list[str] = Field(default_factory=list)


class Sample(BaseModel):
    id: UUID
    text: str
    normalized_text: str | None
    created_at: datetime
    status: Literal["generating", "ready", "failed"]
    model: str
    voice: str
    duration: float | None
    sample_rate: int | None
    size_bytes: int | None
    error: str | None


class Detail(Dataset):
    voices: tuple[str, ...] = DATASET_VOICES
    samples: list[Sample]


@lru_cache
def initialize(schema):
    with connection(initialize_tables=False) as db:
        db.execute("SELECT pg_advisory_xact_lock(72451903)")
        db.execute("""
            CREATE TABLE IF NOT EXISTS tts_datasets (
                id uuid PRIMARY KEY, name text UNIQUE NOT NULL,
                created_at timestamptz NOT NULL DEFAULT now(),
                deleting boolean NOT NULL DEFAULT false
            );
            CREATE TABLE IF NOT EXISTS tts_samples (
                id uuid PRIMARY KEY,
                dataset_id uuid NOT NULL REFERENCES tts_datasets ON DELETE CASCADE,
                request_id uuid NOT NULL, UNIQUE(dataset_id, request_id),
                text text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
                model text NOT NULL DEFAULT 'gemini', voice text NOT NULL,
                status text NOT NULL DEFAULT 'generating'
                    CHECK(status IN ('generating','ready','failed')),
                duration double precision, sample_rate integer, size_bytes integer, error text
            );
            ALTER TABLE tts_samples ADD COLUMN IF NOT EXISTS normalized_text text
        """)


@contextmanager
def connection(initialize_tables=True, *, autocommit=False):
    env = os.environ
    schema = env.get("POSTGRES_SCHEMA", "public")
    try:
        if initialize_tables:
            initialize(schema)
        with psycopg.connect(
            host=env["POSTGRES_HOST"], port=env["POSTGRES_PORT"], user=env["POSTGRES_USER"],
            password=env["POSTGRES_PASSWORD"], dbname=env["POSTGRES_DB"],
            connect_timeout=6, row_factory=dict_row, autocommit=autocommit,
        ) as db:
            db.execute(sql.SQL("SET search_path TO {}").format(sql.Identifier(schema)))
            yield db
    except psycopg.errors.LockNotAvailable as exc:
        raise HTTPException(409, "Generation in progress. Retry deletion when complete.") from exc
    except psycopg.errors.UniqueViolation as exc:
        raise HTTPException(409, "Dataset name already exists.") from exc
    except (psycopg.Error, KeyError) as exc:
        log.exception("Dataset database unavailable")
        raise HTTPException(503, "Dataset database unavailable.") from exc


@lru_cache
def storage():
    env = os.environ
    client = Minio(f"{env['MINIO_HOST']}:{env['MINIO_PORT']}", env["MINIO_ROOT_USER"],
                   env["MINIO_ROOT_PASSWORD"], secure=env.get("MINIO_SECURE") == "true")
    bucket = env.get("MINIO_BUCKET", "tts-datasets")
    if not client.bucket_exists(bucket):
        try:
            client.make_bucket(bucket)
        except S3Error as exc:
            if exc.code != "BucketAlreadyOwnedByYou":
                raise
    return client, bucket


def key(dataset_id, sample_id):
    return f"datasets/{dataset_id}/{sample_id}.mp3"


def claim(db, item_id):
    return db.execute("SELECT pg_try_advisory_lock(hashtextextended(%s, 0)) AS acquired",
                      (str(item_id),)).fetchone()["acquired"]


def generate(sample_id: UUID):
    # Session locks survive individual statements without keeping a transaction
    # open during model loading. Closing the connection releases the lock.
    with connection(autocommit=True) as db:
        if not claim(db, sample_id):
            return
        row = db.execute("""SELECT s.* FROM tts_samples s JOIN tts_datasets d ON d.id=s.dataset_id
                            WHERE s.id=%s AND s.status='generating' AND NOT d.deleting""",
                         (sample_id,)).fetchone()
        if not row:
            return
        if row["model"] != "gemini":
            # Never forward previously queued local-only input to a remote provider.
            db.execute("UPDATE tts_samples SET status='failed', error=%s WHERE id=%s",
                       ("Legacy generation interrupted. Submit again to use Gemini.", sample_id))
            return
        # Jobs queued before the schema upgrade have no stored synthesis input.
        spoken = row["normalized_text"]
        if spoken is None:
            spoken = gemini.normalize_input(row["text"])
            db.execute("UPDATE tts_samples SET normalized_text=%s WHERE id=%s", (spoken, sample_id))
        failure = "Gemini speech generation failed."
        try:
            speech = gemini.synthesize_normalized(spoken, row["voice"])
            failure = "Audio upload failed."
            client, bucket = storage()
            client.put_object(bucket, key(row["dataset_id"], sample_id), BytesIO(speech.mp3),
                              len(speech.mp3), content_type="audio/mpeg")
        except Exception:
            log.exception("Sample %s: %s", sample_id, failure)
            db.execute("UPDATE tts_samples SET status='failed', error=%s WHERE id=%s",
                       (failure, sample_id))
            return
        db.execute("""UPDATE tts_samples SET status='ready', duration=%s, sample_rate=%s,
                      size_bytes=%s WHERE id=%s""",
                   (speech.duration, speech.sample_rate, len(speech.mp3), sample_id))


@router.get("", response_model=list[Dataset])
def datasets():
    with connection() as db:
        return db.execute("""SELECT d.*, count(s.id) AS sample_count,
                             count(*) FILTER (WHERE s.status='ready') AS ready_count,
                             count(*) FILTER (WHERE s.status='generating') AS generating_count,
                             coalesce(sum(s.duration) FILTER (WHERE s.status='ready'), 0) AS duration_seconds,
                             coalesce(array_agg(DISTINCT s.voice ORDER BY s.voice)
                                 FILTER (WHERE s.status='ready'), ARRAY[]::text[]) AS recorded_voices
                             FROM tts_datasets d
                             LEFT JOIN tts_samples s ON s.dataset_id=d.id
                             GROUP BY d.id ORDER BY d.created_at DESC""").fetchall()


@router.post("", response_model=Dataset, status_code=201)
def create(body: CreateDataset):
    with connection() as db:
        return db.execute("INSERT INTO tts_datasets(id,name) VALUES (%s,%s) RETURNING *",
                          (uuid4(), body.name)).fetchone()


def lookup(db, dataset_id, lock=False):
    query = "SELECT * FROM tts_datasets WHERE id=%s"
    row = db.execute(query + (" FOR UPDATE" if lock else ""), (dataset_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Dataset not found.")
    if row["deleting"]:
        raise HTTPException(409, "Deletion pending. Retry deletion from Datasets.")
    return row


@router.get("/{dataset_id}", response_model=Detail)
def detail(dataset_id: UUID, tasks: BackgroundTasks):
    with connection() as db:
        dataset = lookup(db, dataset_id)
        rows = db.execute("SELECT * FROM tts_samples WHERE dataset_id=%s ORDER BY created_at DESC",
                          (dataset_id,)).fetchall()
    for row in rows:
        if row["status"] == "generating":
            tasks.add_task(generate, row["id"])
    ready = [row for row in rows if row["status"] == "ready"]
    return dict(dataset, samples=rows, sample_count=len(rows), ready_count=len(ready),
                generating_count=sum(row["status"] == "generating" for row in rows),
                duration_seconds=sum(row["duration"] or 0 for row in ready),
                recorded_voices=sorted({row["voice"] for row in ready}))


@router.post("/{dataset_id}/samples", response_model=Sample, status_code=202)
def add(dataset_id: UUID, body: AddSample, tasks: BackgroundTasks):
    with connection() as db:
        lookup(db, dataset_id, lock=True)
        row = db.execute("""SELECT * FROM tts_samples WHERE dataset_id=%s AND request_id=%s""",
                         (dataset_id, body.request_id)).fetchone()
        if row and row["text"] != body.text:
            raise HTTPException(409, "Request ID already used for different text.")
        if not row:
            row = db.execute("""INSERT INTO tts_samples(id,dataset_id,request_id,text,normalized_text,voice,model)
                                VALUES (%s,%s,%s,%s,%s,%s,'gemini') RETURNING *""",
                             (uuid4(), dataset_id, body.request_id, body.text,
                              gemini.normalize_input(body.text), random.choice(DATASET_VOICES))).fetchone()
    if row["status"] == "generating":
        tasks.add_task(generate, row["id"])
    return row


@router.get("/{dataset_id}/samples/{sample_id}/audio", response_class=Response)
def audio(dataset_id: UUID, sample_id: UUID):
    with connection() as db:
        lookup(db, dataset_id)
        if not db.execute("""SELECT id FROM tts_samples WHERE dataset_id=%s AND id=%s
                             AND status='ready'""", (dataset_id, sample_id)).fetchone():
            raise HTTPException(404, "Audio unavailable.")
    try:
        client, bucket = storage()
        obj = client.get_object(bucket, key(dataset_id, sample_id))
        try:
            return Response(obj.read(), media_type="audio/mpeg", headers={"Cache-Control": "private"})
        finally:
            obj.close()
            obj.release_conn()
    except Exception as exc:
        raise HTTPException(503, "Audio storage unavailable.") from exc


@router.delete("/{dataset_id}/samples/{sample_id}", status_code=204)
def delete_sample(dataset_id: UUID, sample_id: UUID):
    with connection() as db:
        lookup(db, dataset_id, lock=True)
        if not claim(db, sample_id):
            raise HTTPException(409, "Generation in progress. Retry deletion when complete.")
        deleted = db.execute("DELETE FROM tts_samples WHERE dataset_id=%s AND id=%s",
                             (dataset_id, sample_id))
        if deleted.rowcount:
            try:
                client, bucket = storage()
                client.remove_object(bucket, key(dataset_id, sample_id))
            except Exception as exc:
                raise HTTPException(503, "Audio cleanup failed. Retry deletion.") from exc


@router.delete("/{dataset_id}", status_code=204)
def delete(dataset_id: UUID):
    # Commit the deletion marker before touching storage so partial cleanup is retryable.
    with connection() as db:
        db.execute("UPDATE tts_datasets SET deleting=true WHERE id=%s", (dataset_id,))
        rows = db.execute("SELECT id FROM tts_samples WHERE dataset_id=%s FOR UPDATE NOWAIT",
                          (dataset_id,)).fetchall()
        if any(not claim(db, row["id"]) for row in rows):
            raise HTTPException(409, "Generation in progress. Retry deletion when complete.")
    try:
        for row in rows:
            client, bucket = storage()
            client.remove_object(bucket, key(dataset_id, row["id"]))
    except Exception as exc:
        raise HTTPException(503, "Storage cleanup incomplete. Retry deletion.") from exc
    with connection() as db:
        db.execute("DELETE FROM tts_datasets WHERE id=%s", (dataset_id,))
