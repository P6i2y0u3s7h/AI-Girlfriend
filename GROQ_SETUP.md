# Groq API Setup — Seorina AI (Free Tier)

Seorina AI uses the **Groq API** with default model **`openai/gpt-oss-120b`** (verified active on Groq's OpenAI-compatible API) exclusively through **Supabase Edge Functions** so your `GROQ_API_KEY` is never exposed to frontend code.

## 1. Prerequisites
- Free Groq account & API key from [console.groq.com](https://console.groq.com)
- Supabase project configured with migrations `001`–`007` executed

## 2. Set Edge Function Secrets
Never put `GROQ_API_KEY` in your frontend `.env`. Set it securely in Supabase:

```powershell
supabase login
supabase link --project-ref YOUR_PROJECT_ID

supabase secrets set GROQ_API_KEY="your-groq-api-key"
supabase secrets set GROQ_MODEL="openai/gpt-oss-120b"
```

## 3. Deploy Edge Functions
```powershell
supabase functions deploy chat
supabase functions deploy detect-mood
supabase functions deploy transcribe
```

## 4. Rate Limit & Free-Quota Handling
- `chat`: **20 requests / 60s** per authenticated user (`openai/gpt-oss-120b`).
- `detect-mood`: **30 requests / 60s** per authenticated user.
- `transcribe`: **15 requests / 60s** per authenticated user (`whisper-large-v3-turbo`, optional override via `GROQ_WHISPER_MODEL`).
- When Groq returns HTTP `429` or the user hits the rate limit, Seorina displays:
  > `"Seorina is taking a little break. Please try again later. ❤️"`
- The app never silently switches to a paid model and never generates fake replies when an API call fails.
