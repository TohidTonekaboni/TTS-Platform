"""Private, line-oriented worker. Keep stdout exclusively for response status."""
import json
import os
import sys
from contextlib import redirect_stdout


def main():
    status = sys.stdout
    with redirect_stdout(sys.stderr):
        try:
            import soundfile as sf
            import torch
            from omnivoice import OmniVoice
        except ImportError:
            print("unavailable", file=status, flush=True)
            return

        device = os.getenv("OMNIVOICE_DEVICE", "mps")
        if device not in ("mps", "cpu") or (device == "mps" and not torch.backends.mps.is_available()):
            print("unavailable", file=status, flush=True)
            return
        model = OmniVoice.from_pretrained(
            os.getenv("OMNIVOICE_MODEL") or "k2-fsa/OmniVoice",
            device_map=device,
            dtype=torch.float16 if device == "mps" else torch.float32,
        )
        for line in sys.stdin:
            job = json.loads(line)
            try:
                audio = model.generate(**job["kwargs"])
                if device == "mps":
                    torch.mps.synchronize()
                sf.write(job["output"], audio[0], 24000, format="RAW", subtype="PCM_16")
            except ValueError:
                print("invalid", file=status, flush=True)
            else:
                print("ok", file=status, flush=True)


if __name__ == "__main__":
    main()
