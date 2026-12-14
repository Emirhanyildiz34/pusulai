"""Root router — aggregates all v1 route modules."""

from fastapi import APIRouter

from app.api.v1 import auth, content, questions, answers, exams, progress, subscriptions, users, challenges, ai_solver, notes

api_router = APIRouter()

api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(content.router)
api_router.include_router(questions.router)
api_router.include_router(answers.router)
api_router.include_router(exams.router)
api_router.include_router(progress.router)
api_router.include_router(subscriptions.router)
api_router.include_router(challenges.router)
api_router.include_router(ai_solver.router)
api_router.include_router(notes.router)
