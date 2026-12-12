export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    if (!env.AI) {
      return new Response(JSON.stringify({ success: false, error: "يرجى ربط AI في إعدادات Cloudflare Pages" }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    const body = await request.json();
    const base64Data = body.imageBase64.includes(",") ? body.imageBase64.split(",")[1] : body.imageBase64;
    const binStr = atob(base64Data);
    const imgArray = Array.from(binStr, c => c.charCodeAt(0));

    const visionRes = await env.AI.run("@cf/llava-hf/llava-1.5-7b-hf", {
      image: imgArray,
      prompt: "Extract all Arabic text, names, numbers, dates, sender organization, and subject from this official document.",
      max_tokens: 512
    });

    const extractedText = visionRes.description || "كتاب رسمي وارد";

    const replyRes = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
      messages: [
        { role: "system", content: "أنت سكرتير إداري عراقي محترف. اكتب كتاباً رسمياً جوابياً باللغة العربية الفصحى يتضمن (إلى / الجهة المرسلة، الموضوع، إشارة إلى كتابكم... ونص الرد الرسمي المناسب مع التقدير). اكتب نص الكتاب فقط بدون مقدمات." },
        { role: "user", content: `محتوى الكتاب الوارد: ${extractedText}\nنوع الجهة: ${body.entityType}\nنوع الرد: ${body.replyType}` }
      ]
    });

    return new Response(JSON.stringify({ success: true, replyText: replyRes.response }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (e) {
    return new Response(JSON.stringify({ success: false, error: e.message }), {
      headers: { "Content-Type": "application/json" }
    });
  }
}
