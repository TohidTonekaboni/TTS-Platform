import logging
from datetime import datetime
from functools import lru_cache
from time import perf_counter
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, ConfigDict

from .datasets import claim, connection, lookup
from .models import chatterbox, piper_lca
from .schemas import ChatterboxRequest, PiperLcaRequest


@lru_cache
def initialize():
    with connection() as db:
        db.execute("SELECT pg_advisory_xact_lock(72451904)")
        db.execute("""
            CREATE TABLE IF NOT EXISTS tts_benchmarks (
                id uuid PRIMARY KEY, dataset_id uuid NOT NULL REFERENCES tts_datasets ON DELETE CASCADE,
                engine text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
            );
            CREATE TABLE IF NOT EXISTS tts_measurements (
                run_id uuid NOT NULL REFERENCES tts_benchmarks ON DELETE CASCADE,
                sample_id uuid NOT NULL REFERENCES tts_samples ON DELETE CASCADE,
                latency double precision, duration double precision, error text,
                PRIMARY KEY (run_id, sample_id)
            )
        """)


router = APIRouter(prefix="/tts/benchmarks", tags=["Benchmarks"], dependencies=[Depends(initialize)])
Engine = Literal["piper-lca", "chatterbox-female", "chatterbox-male"]


class Start(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID
    dataset_id: UUID
    engine: Engine


class Run(BaseModel):
    id: UUID
    dataset_id: UUID
    engine: Engine
    name: str
    created_at: datetime
    total: int
    finished: int
    failed: int
    latency: float | None
    rtf: float | None


class Measurement(BaseModel):
    sample_id: UUID
    text: str
    reference_duration: float
    latency: float | None
    duration: float | None
    error: str | None


SUMMARY = """
    SELECT b.*, d.name, count(*) AS total, count(m.latency) + count(m.error) AS finished,
           count(m.error) AS failed, avg(m.latency) AS latency,
           sum(m.latency)/nullif(sum(m.duration),0) AS rtf
    FROM tts_benchmarks b JOIN tts_datasets d ON d.id=b.dataset_id
    JOIN tts_measurements m ON m.run_id=b.id WHERE NOT d.deleting
"""


def execute(run_id: UUID):
    with connection(autocommit=True) as db:
        if not claim(db, run_id):
            return
        while True:
            row = db.execute("""SELECT b.engine, s.id, s.text FROM tts_measurements m
                JOIN tts_benchmarks b ON b.id=m.run_id JOIN tts_samples s ON s.id=m.sample_id
                JOIN tts_datasets d ON d.id=s.dataset_id
                WHERE m.run_id=%s AND m.latency IS NULL AND m.error IS NULL AND NOT d.deleting
                ORDER BY s.created_at LIMIT 1""", (run_id,)).fetchone()
            if not row:
                return
            try:
                start = perf_counter()
                if row["engine"] == "piper-lca":
                    speech = piper_lca.generate_speech(PiperLcaRequest(text=row["text"]))
                else:
                    speech = chatterbox.generate_speech(ChatterboxRequest(
                        text=row["text"], voice=row["engine"].split("-")[1]))
                latency = perf_counter() - start
            except Exception:
                logging.getLogger("tts").exception("Benchmark synthesis failed for %s", row["id"])
                db.execute("""UPDATE tts_measurements SET error='Synthesis failed'
                              WHERE run_id=%s AND sample_id=%s""", (run_id, row["id"]))
                continue
            db.execute("""UPDATE tts_measurements SET latency=%s, duration=%s
                          WHERE run_id=%s AND sample_id=%s""",
                       (latency, speech.duration, run_id, row["id"]))


@router.post("", status_code=202, response_model=Run)
def start(body: Start, tasks: BackgroundTasks):
    with connection() as db:
        lookup(db, body.dataset_id, lock=True)
        inserted = db.execute("""INSERT INTO tts_benchmarks(id,dataset_id,engine)
            VALUES (%s,%s,%s) ON CONFLICT DO NOTHING""", (body.id, body.dataset_id, body.engine))
        if inserted.rowcount:
            rows = db.execute("""INSERT INTO tts_measurements(run_id,sample_id)
                SELECT %s,id FROM tts_samples WHERE dataset_id=%s AND status='ready'""",
                              (body.id, body.dataset_id))
            if not rows.rowcount:
                raise HTTPException(409, "Generate at least one ready sample first.")
        run = db.execute(SUMMARY + " AND b.id=%s GROUP BY b.id,d.name", (body.id,)).fetchone()
        if not run or run["dataset_id"] != body.dataset_id or run["engine"] != body.engine:
            raise HTTPException(409, "Run ID already used.")
    tasks.add_task(execute, body.id)
    return run


@router.get("", response_model=list[Run])
def runs(tasks: BackgroundTasks):
    with connection() as db:
        rows = db.execute(SUMMARY + " GROUP BY b.id,d.name ORDER BY b.created_at DESC").fetchall()
    for row in rows:
        if row["finished"] < row["total"]:
            tasks.add_task(execute, row["id"])
    return rows


@router.get("/{run_id}", response_model=list[Measurement])
def results(run_id: UUID):
    with connection() as db:
        rows = db.execute("""SELECT m.*, s.text, s.duration AS reference_duration
            FROM tts_measurements m JOIN tts_samples s ON s.id=m.sample_id
            WHERE m.run_id=%s ORDER BY s.created_at""", (run_id,)).fetchall()
    if not rows:
        raise HTTPException(404, "Benchmark not found.")
    return rows
