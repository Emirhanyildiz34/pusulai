import sqlite3

conn = sqlite3.connect('backend/yks.db')
cursor = conn.cursor()

tables = [t[0] for t in cursor.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
for t in tables:
    sql = cursor.execute(f"SELECT sql FROM sqlite_master WHERE name='{t}'").fetchone()[0]
    if "BIGINT" in sql:
        print(f"Table with BIGINT: {t}\n{sql}\n")

users = cursor.execute("SELECT id, email, full_name, is_active FROM users").fetchall()
print("Users:", users)

# Check user profile
if 'user_profiles' in tables:
    profiles = cursor.execute("SELECT * FROM user_profiles").fetchall()
    print("User profiles:", profiles)

# Check questions topic mapping
q_topics = cursor.execute("SELECT t.id, t.name, t.grade_level, t.subject_id, COUNT(q.id) FROM topics t LEFT JOIN questions q ON q.topic_id = t.id GROUP BY t.id HAVING COUNT(q.id) > 0").fetchall()
print(f"Number of topics with questions: {len(q_topics)}")
for t in q_topics[:10]:
    print("Topic with questions:", t)

# Check topics with 0 questions
zero_q_topics = cursor.execute("SELECT t.id, t.name, t.grade_level, t.subject_id, COUNT(q.id) FROM topics t LEFT JOIN questions q ON q.topic_id = t.id GROUP BY t.id HAVING COUNT(q.id) = 0").fetchall()
print(f"Number of topics with 0 questions: {len(zero_q_topics)}")
for t in zero_q_topics[:10]:
    print("Topic with 0 questions:", t)
