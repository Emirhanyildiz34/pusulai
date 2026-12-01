import os
import httpx
import asyncio

async def test():
    api_key = os.getenv("GROQ_API_KEY", "")
    models_to_test = [
        "openai/gpt-oss-120b",
        "openai/gpt-oss-20b",
        "groq/compound",
        "groq/compound-mini",
    ]
    async with httpx.AsyncClient(timeout=30) as client:
        for model in models_to_test:
            print(f"\n--- Testing {model} ---")
            r = await client.post(
                'https://api.groq.com/openai/v1/chat/completions',
                headers={
                    'Authorization': f'Bearer {api_key}',
                    'Content-Type': 'application/json'
                },
                json={
                    'model': model,
                    'messages': [{'role': 'user', 'content': 'Merhaba, Türkçe bir test mesajı. Kısaca yanıtla.'}],
                    'max_tokens': 50
                }
            )
            print("Status:", r.status_code)
            if r.status_code == 200:
                print("Response:", r.json()['choices'][0]['message']['content'])
            else:
                print("Error:", r.text[:300])

asyncio.run(test())
