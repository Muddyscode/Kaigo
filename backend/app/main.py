from fastapi import FastAPI

app = FastAPI()

@app.get("/")
def read_root():
    return {"message": "Welcome to GasGo Backend!"}

@app.get("/status")
def read_status():
    return {"status": "Backend is running"}
