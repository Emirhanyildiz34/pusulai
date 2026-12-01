"""AI Analysis service — GPT-powered performance reports (PRO only)."""

from openai import AsyncOpenAI

from app.core.config import settings
from app.repositories.answer_repo import AnswerRepository
from app.schemas.progress import AIReportResponse
from app.services.gamification_service import GamificationService


class AIAnalysisService:
    def __init__(self, db):
        self._db = db
        self._answer_repo = AnswerRepository(db)
        
        # Use Groq API by redirecting OpenAI client base_url
        groq_api_key = settings.openai_api_key # we assume they place the groq key in OPENAI_API_KEY for simplicity, or we can use a new variable.
        self._client = AsyncOpenAI(
            api_key=groq_api_key, 
            base_url="https://api.groq.com/openai/v1"
        ) if groq_api_key else None

    async def generate_report(self, user) -> AIReportResponse:
        # Gather data
        weak_topics = await self._answer_repo.get_weak_topics(user.id, days=30, limit=10)
        subject_stats = await self._answer_repo.get_subject_stats(user.id)

        # Build context for AI
        context_lines = ["Öğrenci Performans Verileri:"]
        for stat in subject_stats:
            net = GamificationService.calculate_net(stat["correct_count"], stat["wrong_count"])
            rate = GamificationService.calculate_success_rate(net, stat["total_questions"])
            context_lines.append(
                f"- {stat['subject_name']}: {stat['total_questions']} soru, "
                f"Doğru: {stat['correct_count']}, Yanlış: {stat['wrong_count']}, "
                f"Net: {net}, Başarı: %{rate}"
            )

        if weak_topics:
            context_lines.append("\nZayıf Konular:")
            for wt in weak_topics:
                context_lines.append(
                    f"- {wt.get('subject_name', '')}/{wt['topic_name']}: "
                    f"{wt['total']} soru, %{wt['success_rate']} başarı"
                )

        context = "\n".join(context_lines)

        # Generate AI report
        if self._client:
            response = await self._client.chat.completions.create(
                model="openai/gpt-oss-120b",
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "Sen bir YKS sınav danışmanısın. Öğrencinin performans verilerini analiz et. "
                            "Türkçe yanıt ver. Kısa, net ve motive edici ol. "
                            "Zayıf konulara odaklan ve haftalık çalışma planı öner."
                        ),
                    },
                    {
                        "role": "user",
                        "content": f"Aşağıdaki verilere göre performans raporu ve çalışma planı oluştur:\n\n{context}",
                    },
                ],
                max_tokens=1000,
                temperature=0.7,
            )
            report_text = response.choices[0].message.content or "Rapor oluşturulamadı."

            # Ask for study plan
            plan_response = await self._client.chat.completions.create(
                model="openai/gpt-oss-120b",
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "Sen bir YKS sınav planlamacısısın. Öğrencinin zayıf konularına göre "
                            "7 günlük detaylı çalışma planı oluştur. Türkçe yanıt ver. "
                            "Her gün için konu ve soru sayısı belirt."
                        ),
                    },
                    {
                        "role": "user",
                        "content": f"Bu verilere göre haftalık çalışma planı oluştur:\n\n{context}",
                    },
                ],
                max_tokens=4000,
                temperature=0.7,
            )
            study_plan = plan_response.choices[0].message.content or "Plan oluşturulamadı."
        else:
            report_text = "AI analiz servisi şu anda yapılandırılmamış. Lütfen daha sonra tekrar deneyin."
            study_plan = "Çalışma planı oluşturmak için AI servisinin aktif olması gerekiyor."

        return AIReportResponse(
            report=report_text,
            weak_topics=weak_topics,
            study_plan=study_plan,
        )
