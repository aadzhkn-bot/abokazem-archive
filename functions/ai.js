export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json();
    const imageUrl = body.imageBase64.startsWith("data:") ? body.imageBase64 : `data:image/jpeg;base64,${body.imageBase64}`;

    const aiRes = await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", {
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `اقرأ هذا الكتاب الرسمي واكتب رداً رسمياً عراقياً باللغة العربية الفصحى يتضمن (إلى / الجهة المرسلة، الموضوع، إشارة إلى كتابكم... ونص الرد المناسب مع التقدير). نوع الجهة: ${body.entityType}، نوع الرد: ${body.replyType}. اكتب نص الكتاب فقط بدون مقدمات.`
            },
            {
              type: "image_url",
              image_url: { url: imageUrl }
            }
          ]
        }
      ],
      max_tokens: 500
    });

    const finalReply = aiRes.response || aiRes.description || "تعذر استخراج النص";

    return new Response(JSON.stringify({ success: true, replyText: finalReply }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (e) {
    return new Response(JSON.stringify({ success: false, error: e.message }), {
      headers: { "Content-Type": "application/json" }
    });
  }
}
