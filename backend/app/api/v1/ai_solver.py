from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from app.api.deps import get_current_user, get_db
from app.models.user import User
from app.models.activity import AIQuestionSolution
from app.services.ai_solver_service import ai_solver_service

router = APIRouter(prefix="/ai-solver", tags=["ai-solver"])

@router.post("/solve")
async def solve_question(
    prompt: Optional[str] = Form(None),
    image: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if not prompt and not image:
        raise HTTPException(status_code=400, detail="Lütfen bir soru metni veya fotoğrafı gönderin.")

    image_bytes = None
    mime_type = "image/jpeg"
    
    if image:
        image_bytes = await image.read()
        mime_type = image.content_type or "image/jpeg"
        
    try:
        solution = await ai_solver_service.solve_question(
            text_prompt=prompt,
            image_bytes=image_bytes,
            mime_type=mime_type
        )

        # Save to database
        db_solution = AIQuestionSolution(
            user_id=current_user.id,
            question_text=prompt,
            solution_text=solution
        )
        db.add(db_solution)
        await db.commit()
        await db.refresh(db_solution)

        return {"solution": solution, "id": db_solution.id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
