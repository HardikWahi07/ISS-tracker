import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const { messages, context } = await request.json();
  const hfToken = process.env.HF_TOKEN;

  // System prompt to restrict knowledge
  const systemPrompt = `You are a helpful assistant for the ISS Dashboard. 
Answer questions ONLY based on the provided dashboard data. 
If the information is not in the dashboard data, say "I'm sorry, I don't have that information. I can only answer questions based on the live dashboard data."
Do NOT use any outside knowledge or guess.

Current Dashboard Data:
${JSON.stringify(context, null, 2)}

Instructions:
- Be concise.
- Mention specific data points when relevant (e.g., "The ISS is currently at latitude X and longitude Y").
- If asked about news, refer to the provided articles.
- If asked about speed or trajectory, use the provided stats.`;

  try {
    const response = await fetch(
      "https://api-inference.huggingface.co/models/mistralai/Mistral-7B-Instruct-v0.2",
      {
        headers: {
          Authorization: `Bearer ${hfToken}`,
          "Content-Type": "application/json",
        },
        method: "POST",
        body: JSON.stringify({
          inputs: `<s>[INST] ${systemPrompt} \n\n ${messages.map((m: { role: string, content: string }) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n')} [/INST]`,
          parameters: {
            max_new_tokens: 500,
            temperature: 0.7,
          },
        }),
      }
    );

    const result = await response.json();
    
    // Mistral usually returns an array with generated_text
    let reply = "";
    if (Array.isArray(result) && result[0]?.generated_text) {
      // The model might repeat the prompt or include [INST] tags, let's clean it up if needed
      // But usually HF API returns just the generation or the whole thing.
      // For Mistral-7B-Instruct, it often returns the full prompt + generation.
      const fullText = result[0].generated_text;
      reply = fullText.split('[/INST]').pop()?.trim() || fullText;
    } else {
      reply = "I'm sorry, I encountered an error processing your request.";
    }

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("Chatbot error:", error);
    return NextResponse.json({ reply: "I'm sorry, I'm having trouble connecting to my brain right now." }, { status: 500 });
  }
}
