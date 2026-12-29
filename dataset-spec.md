# DigiPay Persian TTS dataset specification

## 1. Purpose and scope

Build a versioned, human-reviewed baseline of **1,000 Persian prompts** for comparing text-to-speech models in DigiPay customer interactions. Generate a Gemini reference for each prompt and evaluate each candidate on the same input. A reviewer determines the correct spoken content, including acceptable variants. Gemini can also make mistakes.

Keep the evaluation corpus separate from any future fine-tuning corpus. The targets below guide collection and review. They describe the proposed dataset and platform capabilities, including features still to be implemented.

| Characteristic | Independent evaluation | Fine-tuning |
| --- | --- | --- |
| Goal | Compare correctness, naturalness and performance | Adapt a model to the target domain |
| Initial size | 500–1,000 samples, targeting 1,000 for v1 | 5,000–20,000 samples for initial experiments |
| Clip length | Typically 2–30 seconds, with longer stress cases | Mostly 3–15 seconds |
| Text selection | Broad coverage and deliberately difficult cases | Balanced coverage of expected production traffic |
| Audio source | Gemini and optionally authorized human references | Recordings with explicit training rights |
| Review | Human review of every reference | Automated checks plus human review |
| Versioning | Freeze each approved release | Expand through versioned releases |
| Training use | Excluded from training and tuning | Only the authorized training split |

At seven seconds per clip, 1,000 references provide about 1 hour and 57 minutes of audio. Report actual duration after generation.

## 2. Evaluation corpus composition

Assign each prompt one primary category for counting. Use additional tags for overlapping features. For example, a payment reminder can belong to FA-Financial and carry both date and currency tags.

| Dataset | Prompts | Coverage |
| --- | ---: | --- |
| FA-General | 100 | Everyday Persian and common sentence structures |
| FA-Financial | 150 | Banking, credit, installments and DigiPay terminology |
| FA-Numbers | 100 | Amounts, decimals, percentages, codes and leading zeros |
| FA-Date-Time | 50 | Solar Hijri dates, weekdays and times |
| FA-English-Mixed | 100 | Persian-English code-switching, acronyms and brand names |
| FA-Pronunciation | 100 | Homographs, unwritten vowels, ezafe and compound words |
| FA-Conversational | 100 | Informal phrasing, contractions and spoken Persian |
| FA-Prosody | 75 | Questions, pauses, emphasis and emotional tone |
| FA-Long-Text | 50 | Multi-sentence stability, repetition and omissions |
| FA-Edge-Cases | 75 | Symbols, abbreviations, mixed digits and unusual spacing |
| FA-Customer-Support | 100 | Realistic requests, explanations and troubleshooting |
| **Total** | **1,000** | |

Use fictional customer information, account identifiers and verification codes. Exclude real customer data and credentials from prompts sent to external providers.

### Length distribution

Count whitespace-separated words in the original prompt, excluding standalone punctuation. Keep Persian half-spaces inside words. Check these targets across the full corpus independently of category.

| Words | Share | Prompts |
| --- | ---: | ---: |
| 1–5 | 15% | 150 |
| 6–15 | 35% | 350 |
| 16–30 | 30% | 300 |
| 31–60 | 15% | 150 |
| 61 or more | 5% | 50 |
| **Total** | **100%** | **1,000** |

## 3. Example prompts

| Category | Examples |
| --- | --- |
| General | امروز هوا آفتابی است. |
| Financial | درخواست افزایش سقف اعتبار شما با موفقیت ثبت شد. |
| Financial | برای پرداخت اقساط معوق، وارد بخش اعتبار دیجی‌پی شوید. |
| Numbers | موجودی کیف پول شما ۱۲٬۵۴۰٬۰۰۰ ریال است. |
| Numbers | مبلغ ۲ میلیون و ۳۵۰ هزار تومان پرداخت شد. |
| Numbers | نرخ سود سالانه ۲۳٫۵ درصد است. |
| Numbers | کد تأیید شما ۰۴۷۲۹۱ است. |
| Date and time | سررسید قسط بعدی شما ۱۴۰۵/۰۸/۲۳ است. |
| Date and time | درخواست شما ساعت ۱۶:۴۵ ثبت شده است. |
| Mixed language | برای فعال‌سازی IPG وارد پنل کاربری شوید. |
| Mixed language | لطفاً کد OTP ارسال‌شده را وارد کنید. |
| Mixed language | سرویس Buy Now Pay Later برای شما فعال شد. |
| Mixed language | نسخه جدید اپلیکیشن DigiPay را نصب کنید. |
| Conversational | می‌خوام بدونم چقدر اعتبار دارم. |
| Conversational | اگه امروز پرداخت کنم، جریمه می‌شم؟ |
| Prosody | پرداخت شما با موفقیت انجام شد! |
| Prosody | آیا از لغو درخواست خود مطمئن هستید؟ |
| Prosody | متأسفانه امکان انجام این تراکنش وجود ندارد. |
| Edge cases | مبلغ 125٬۰۰۰ تومان با تخفیف ۱۰٪ محاسبه شد. |
| Customer support | چرا پولم هنوز برنگشته؟ |
| Customer support | لطفاً چند لحظه صبر کنید، در حال بررسی درخواست شما هستیم. |

### Context-dependent pronunciation

Keep the input unmarked. Store the intended reading separately so the model must infer it from context.

| Input | Intended reading |
| --- | --- |
| کرم ابریشم روی برگ قرار داشت. | کِرم |
| این کرم برای پوست خشک مناسب است. | کِرِم |
| از کرم و بخشندگی شما سپاسگزارم. | کَرَم |

Sentences about شیر آب، شیر تازه and شیر جنگل test different meanings with the same pronunciation. Keep them separate from tests of vowel disambiguation.

### Long-form stability

> اگر مبلغ قسط از حساب شما کسر شده اما هنوز در برنامه به‌عنوان پرداخت‌نشده نمایش داده می‌شود، ابتدا بخش سوابق تراکنش‌ها را بررسی کنید. اگر رسید پرداخت را در این بخش پیدا کردید، شماره پیگیری را یادداشت کنید و هنگام تماس با پشتیبانی در اختیار کارشناس قرار دهید. لطفاً تا زمانی که وضعیت تراکنش قبلی مشخص نشده است، همان قسط را دوباره پرداخت نکنید.

Check that the model preserves sentence order, pauses, negation and the final instruction.

## 4. Text normalization and reference audio

Retain the original input exactly as submitted. Store a human-reviewed spoken transcription and any acceptable alternatives separately. Send the original prompt to all models for end-to-end evaluation. If testing synthesis on normalized input, record it as a separate evaluation condition.

**Original**

> مبلغ ۱٬۲۵۰٬۰۰۰ تومان در تاریخ ۱۴۰۵/۰۲/۱۵ پرداخت شد.

**Expected spoken form**

> مبلغ یک میلیون و دویست و پنجاه هزار تومان در تاریخ پانزدهم اردیبهشت هزار و چهارصد و پنج پرداخت شد.

Read verification codes digit by digit, including leading zeros. Preserve currency units, decimal values and dates. Record acceptable readings of acronyms and common alternative date expressions before scoring.

| Reference setting | Target |
| --- | --- |
| Model and voice | Gemini TTS, Zephyr |
| Locale | Persian (fa-IR) |
| Delivery | Natural, neutral, professional, normal speed unless tagged otherwise |
| Master audio | Mono 16-bit PCM WAV or lossless FLAC at the native generation rate |
| Playback | MP3 derivative for browser playback |
| Quality | Complete speech without clipping, background music or distracting noise |

The current Gemini pipeline converts PCM to MP3. Preserve the original PCM in a lossless container before encoding playback copies when implementing master storage. Converting an existing MP3 to WAV cannot recover lost detail.

## 5. Proposed metadata

Keep dataset and sample metadata in PostgreSQL and audio objects in MinIO. Use stable IDs and retain source provenance through exports.

| Fields | Purpose or example |
| --- | --- |
| dataset_id, dataset_version, sample_id | Stable identifiers and frozen release membership |
| purpose, dataset_split | Independent evaluation, or fine-tuning with train, validation or test split |
| text, normalized_text, accepted_readings | Original input, spoken transcription and valid variants |
| language, category, subcategory | fa-IR, financial, currency |
| difficulty, tags | hard, number, currency |
| speaking_style, emotion, text_type | neutral, informative, formal |
| word_count, template_group | Length coverage and leakage checks |
| source, provider, model, model_version, voice | Synthetic or human origin, provider, exact model ID and voice |
| generation_settings, created_at | Reproducible configuration and timestamp |
| duration, sample_rate, channels, audio_format | Audio properties measured from the master |
| master_key, playback_key, checksum | Storage locations and integrity verification |
| generation_status, error | Generation outcome and failure reason |
| quality_status, reviewer, review_notes | Pending, approved or rejected, with review history |
| training_allowed, rights_reference | Default false, with evidence of any approved training rights |

## 6. Review and release

1. Check category and length targets. Detect exact duplicates, near-duplicates and repeated templates across splits.
2. Have a fluent Persian reviewer verify the expected spoken forms and mark critical values such as amounts, dates and codes.
3. Generate the reference, verify that it decodes, and check duration, silence, clipping and completeness.
4. Listen to each reference against the approved text. Reject or regenerate incorrect readings and retain the reason. Keep difficult prompts in the corpus even when Gemini fails.
5. Freeze a release manifest with prompt IDs, text, approved variants, model settings and audio checksums. Record unresolved reference failures separately.
6. Publish changes as a new version. Record the dataset version on every run so historical results remain comparable.

## 7. Evaluation protocol

Run Gemini and each candidate, such as Piper LCA or Chatterbox, on the same frozen prompt set. Record model version, voice, configuration, hardware, concurrency and cold or warm start conditions. Score each output against the reviewed text. Use reference playback for listening comparisons.

| Metric | Measurement | Preferred direction |
| --- | --- | --- |
| Word error rate (WER) | Word edits divided by reference word count | Lower |
| Character error rate (CER) | Character edits divided by reference character count | Lower |
| Mean opinion score (MOS) | Average blinded listener rating of naturalness on a 1–5 scale | Higher |
| Pronunciation accuracy | Correctly pronounced target words divided by tested words | Higher |
| Critical-value accuracy | Exact preservation of amounts, units, codes, dates and percentages | Higher |
| Hallucination rate | Fraction of outputs with added speech | Lower |
| Omission rate | Fraction of outputs missing expected speech | Lower |
| Real-time factor (RTF) | Total synthesis seconds divided by total generated audio seconds | Lower |
| Latency | End-to-end generation time, including median and 95th percentile | Lower |
| Failure rate | Failed requests divided by attempted requests | Lower |
| Speaker similarity | Voice identity match only when the intended speaker is shared | Higher |

Use a consistent Persian ASR system and scoring normalization for WER and CER. Record the ASR version and manually verify disputed readings, especially numbers. Randomize playback order and hide model names for human listening tests.

Report aggregate and per-category results, sample counts and failures. Calculate timing metrics over successful outputs and disclose exclusions. Flag financial errors separately so high naturalness cannot conceal a wrong amount, currency or payment instruction.

## 8. Fine-tuning corpus

Use authorized recordings with accurate transcripts and consistent capture conditions. Choose the corpus size according to the base model and adaptation goal. The estimates below assume seven seconds per clip.

| Milestone | Audio hours | Approximate clips |
| --- | ---: | ---: |
| Initial experiment | 1 | 514 |
| Proof of concept | 5 | 2,570 |
| Domain adaptation | 20 | 10,285 |
| Larger fine-tuning project | 50 | 25,714 |
| Extended corpus | 100 | 51,428 |

Start with a **90% training, 5% validation, 5% test** split within the authorized fine-tuning corpus. Group related templates, near-duplicates and alternate recordings of a prompt before splitting. Hold out speakers when testing generalization to unseen voices. Exclude the independent evaluation corpus and its variants from all training and tuning.

### Rights and provenance

Mark Gemini audio as evaluation-only by default. Review the applicable provider terms and intended use before any training export. The [Gemini API terms](https://ai.google.dev/gemini-api/terms) restrict development of competing models. [OpenRouter terms](https://openrouter.ai/terms) also require compliance with provider terms. Prefer human recordings with documented speaker consent and training rights. Exclude any sample without verified permission from training exports.

