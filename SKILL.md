---
name: viral-clipper
description: Viral Clipper - installs, runs and troubleshoots a local AI app that turns long videos (YouTube links, live streams or video files) into viral 9:16 Shorts/Reels with Hinglish or English captions, a title, and webcam-over-gameplay layout.
---
# Sachin's Viral Clipper

A personal AI clipping app created by **Sachin** ([YouTube @indianpc8602](https://www.youtube.com/@indianpc8602) · [Instagram @sachin_840480](https://www.instagram.com/sachin_840480/) · [GitHub Sachin-840480](https://github.com/Sachin-840480)).
It runs fully on the user's own PC and serves a web UI at **http://localhost:3000**.

What it does:

- Takes a YouTube link, a live stream, or a local video file.
- Finds the most viral moments (speech, energy, laughter, YouTube "most replayed", plus Gemini AI judging).
- Makes 9:16 1080p shorts: webcam on top + gameplay below when a facecam is found, otherwise centred/blurred fit.
- Burns word-by-word captions (Hinglish in English letters, or English; auto-detected) in 9 styles and 8 fonts, plus a title box.
- Fast on NVIDIA GPUs (Whisper on CUDA + NVENC encoding); also works on CPU, just slower.

The complete app source is bundled in this skill at `app/` (next to this file).

## How to help the user

Talk simply; many users are creators, not developers. Explain what you are about to do before running long installs. Never print or echo the contents of `backend/.env` (it holds their API key).

### 1. Install (first time)

1. **Pick an install folder.** Ask the user, or default to `~/ViralClipper` (Windows: `%USERPROFILE%\ViralClipper`). Copy the whole `app/` folder from this skill there. Do **not** run the app from inside the skill folder, because generated videos would fill it.
2. **Prerequisites** (the setup script checks these and tells you what is missing):

   | Tool          | Version                | Windows                               | macOS                        | Ubuntu/Debian                                   |
   | ------------- | ---------------------- | ------------------------------------- | ---------------------------- | ----------------------------------------------- |
   | Python        | 3.10–3.12 (3.11 best) | `winget install Python.Python.3.11` | `brew install python@3.11` | `sudo apt install python3.11 python3.11-venv` |
   | Node.js       | 18+                    | `winget install OpenJS.NodeJS.LTS`  | `brew install node`        | from nodejs.org                                 |
   | FFmpeg        | any recent full build  | `winget install Gyan.FFmpeg`        | `brew install ffmpeg`      | `sudo apt install ffmpeg`                     |
   | NVIDIA driver | optional, for speed    | GeForce driver                        | n/a                          | `nvidia-driver-5xx`                           |

   Ask before installing system software. After installing on Windows, a **new terminal** is needed so PATH updates.
   Python 3.13+ is not supported yet by some packages; use 3.11 if they have several versions.
3. **Run setup** from the install folder:

   - Windows: `powershell -ExecutionPolicy Bypass -File setup_windows.ps1`
   - macOS/Linux: `bash setup_mac_linux.sh`

   It creates a `.venv`, installs Python packages (~3–5 GB with GPU libraries, several minutes), runs `npm install` in `frontend/`, and creates `backend/.env` from `backend/.env.example`. Run it in the background if your tool times out on long commands.
4. **Gemini key (optional, recommended).** Free key at https://aistudio.google.com/apikey. The user pastes it into `backend/.env` as `GEMINI_API_KEY=...` (no quotes). Prefer letting the user edit the file themselves; never ask them to paste the key into chat. Without a key the app still works with built-in scoring, but titles and Hinglish spelling are weaker.

### 2. Start / stop

- Windows: double-click `start_windows.bat` (or run it). macOS/Linux: `./start_mac_linux.sh`.
- Open **http://localhost:3000**. The first page load takes ~20 s while it compiles.
- The web app auto-starts the Python backend (`backend/server.py`, port **8765**), which preloads the speech model. The first job also downloads the Whisper model (~1.5 GB, once).
- Stop: close the window / Ctrl+C. The backend keeps running in the background for fast next jobs; to stop it too, end the `python server.py` process.

### 3. Using the app

1. Paste a YouTube/live URL, or a file path, or upload a video → **Analyze** (reads title, length, live status).
2. Optional: pick a **time range** (for long streams), **number of clips** (min 2), **length preset** (Quick, Shorts, Reels, Long or Custom up to 180 s).
3. Choose **caption style**, **font**, title on/off, language, and Hindi quality.
4. Generate. The job page shows progress, then previews with download buttons.

### 4. Where files go

- Finished shorts: `backend/output/<job-id>/` (`.mp4` files + `clips.json` with titles and timings).
- Temporary working files, uploads and logs: `backend/data/`.

### 5. Settings (`backend/.env`)

Useful keys include `GEMINI_API_KEY`, `GEMINI_MODEL`, `TRANSCRIBE_LANGUAGE`, `CAPTION_SCRIPT`, `WHISPER_DEVICE`, `VIDEO_ENCODER`, `DEFAULT_CAPTION_STYLE`, `MIN_CLIP_SCORE`, `INTRO_SKIP_SEC`, and `OUTRO_SKIP_SEC`.

Restart the app after editing.

### Credits

Created by **Sachin**. Follow on [YouTube](https://www.youtube.com/@indianpc8602), [Instagram](https://www.instagram.com/sachin_840480/), and [GitHub](https://github.com/Sachin-840480).
