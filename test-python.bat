@echo off
cd /d D:\maths\area-volume-estimator\python-service
"C:\Users\DEEBHAN\AppData\Local\Python\bin\python.exe" -c "import fastapi, uvicorn, numpy, cv2, torch, segment_anything; print('All packages OK')"