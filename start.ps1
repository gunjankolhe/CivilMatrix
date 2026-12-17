$env:PATH = "C:\Program Files\nodejs;$env:PATH"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd d:\CivilMatrix\backend; .\.venv\Scripts\uvicorn main:app --host 127.0.0.1 --port 8000 --reload"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd d:\CivilMatrix\frontend; & 'C:\Program Files\nodejs\npm.cmd' run dev"

