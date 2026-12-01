import os
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "").strip()

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=OPENROUTER_API_KEY,
)

print("Sending request...")
try:
    response = client.chat.completions.create(
        model="deepseek/deepseek-chat",
        messages=[
            {"role": "user", "content": "Merhaba, nasılsın?"}
        ],
        max_tokens=50
    )
    print("Response:")
    print(response.choices[0].message.content)
except Exception as e:
    print("Error:", e)
