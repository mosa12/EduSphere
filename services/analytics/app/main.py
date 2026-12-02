from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import List

app = FastAPI(title="EduSphere Learning Analytics", version="1.0.0")

class Answer(BaseModel):
    question_id: str
    selected: int = Field(ge=0)
    correct: int = Field(ge=0)

class GradeRequest(BaseModel):
    answers: List[Answer]
    pass_mark: int = Field(default=60, ge=0, le=100)

class LearnerMetric(BaseModel):
    learner: str
    completion: float = Field(ge=0, le=100)
    average_score: float = Field(ge=0, le=100)
    days_inactive: int = Field(ge=0)

@app.get("/health")
def health():
    return {"status": "ok", "service": "analytics"}

@app.post("/grade")
def grade(payload: GradeRequest):
    if not payload.answers:
        raise HTTPException(status_code=422, detail="At least one answer is required")
    correct = sum(a.selected == a.correct for a in payload.answers)
    score = round(correct / len(payload.answers) * 100)
    return {"score": score, "correct": correct, "total": len(payload.answers),
            "passed": score >= payload.pass_mark}

@app.post("/analytics/cohort")
def cohort(metrics: List[LearnerMetric]):
    if not metrics:
        raise HTTPException(status_code=422, detail="Cohort cannot be empty")
    at_risk = [m.learner for m in metrics if m.completion < 40 or m.days_inactive >= 14 or m.average_score < 50]
    return {"learners": len(metrics),
            "average_completion": round(sum(m.completion for m in metrics)/len(metrics), 1),
            "average_score": round(sum(m.average_score for m in metrics)/len(metrics), 1),
            "at_risk": at_risk}
