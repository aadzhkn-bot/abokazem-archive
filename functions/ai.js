export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json();
    let extractedText = body.pdfText || "";

    if (!extractedText && body.imageBase64) {
      const base64Data = body.imageBase64.split(",")[1];
      const binStr = atob(base64Data);
      const imgArray = Array.from(binStr, c => c.charCodeAt(0));

      const visionRes = await env.AI.run("@cf/llava-hf/llava-1.5-7b-hf", {
        image: imgArray,
        prompt: "Extract all Arabic text, document number, date, sender organization, and subject from this official letter.",
        max_tokens: 512
      });
      extractedText = visionRes.description || "كتاب رسمي وارد";
    }

    const replyRes = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
      messages: [
        { role: "system", content: "أنت سكرتير إداري عراقي محترف. اكتب كتاباً رسمياً جوابياً باللغة العربية الفصحى يتضمن (إلى / الجهة المرسلة، الموضوع، إشارة إلى كتابكم المرقم... ونص الرد الرسمي المناسب مع التقدير). اكتب نص الكتاب فقط بدون أي مقدمات." },
        { role: "user", content: `محتوى الكتاب الوارد: ${extractedText}\nنوع الجهة: ${body.entityType}\nنوع الرد: ${body.replyType}` }
      ]
    });

    return new Response(JSON.stringify({ success: true, replyText: replyRes.response }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (e) {
    return new Response(JSON.stringify({ success: false, error: e.message }), {
      status: 500, headers: { "Content-Type": "application/json" }
    });
  }
}

