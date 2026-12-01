import google.generativeai as genai
from app.core.config import settings
from fastapi import HTTPException
import base64

# Initialize Gemini only if API key is provided
if settings.gemini_api_key:
    genai.configure(api_key=settings.gemini_api_key)

class AISolverService:
    def __init__(self):
        # We use gemini-1.5-flash as the default for good balance of speed, cost, and vision capabilities
        self.model_name = "gemini-1.5-flash"
        
    def _get_model(self):
        if not settings.gemini_api_key:
            raise HTTPException(status_code=500, detail="Gemini API Key is not configured.")
        return genai.GenerativeModel(self.model_name)

    async def solve_question(self, text_prompt: str, image_bytes: bytes = None, mime_type: str = "image/jpeg"):
        """
        Solves a question using Gemini API.
        If image_bytes is provided, it uses a multimodal prompt.
        """
        model = self._get_model()
        
        system_instruction = (
            "Sen uzman bir YKS (Yükseköğretim Kurumları Sınavı) öğretmenisin. "
            "Öğrencinin gönderdiği soruyu adım adım, mantığını açıklayarak ve anlaşılır bir Türkçe ile çöz. "
            "Eğer matematiksel formüller kullanman gerekirse mutlaka Markdown ve LaTeX formatında yaz. "
            "Sadece cevabı verip geçme, çözüm yolunu öğret."
        )
        
        contents = [system_instruction]
        
        if image_bytes:
            image_part = {
                "mime_type": mime_type,
                "data": image_bytes
            }
            contents.append(image_part)
            
        if text_prompt:
            contents.append(text_prompt)
            
        try:
            # Using generate_content_async if available, otherwise fallback to sync
            response = await model.generate_content_async(contents)
            return response.text
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Yapay zeka yanıt üretirken hata oluştu: {str(e)}")

ai_solver_service = AISolverService()
