export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    if (!env.AI) {
      return new Response(JSON.stringify({ success: false, error: "يرجى ربط AI في إعدادات Cloudflare Pages" }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    const body = await request.json();
    const imageUrl = body.imageBase64.startsWith("data:") ? body.imageBase64 : `data:image/jpeg;base64,${body.imageBase64}`;

    // إرسال الموافقة على ترخيص Meta تلقائياً
    try {
      await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", { prompt: "agree" });
    } catch (ignore) {}

    const aiRes = await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", {
      messages: [
        {
          role: "system",
          content: "أنت سكرتير إداري عراقي محترف. اقرأ صورة الكتاب الرسمي المرفقة بدقة واستخرج كافة بياناتها (الجهة المرسلة، رقم الكتاب، التاريخ، الاسم، والموضوع)، ثم اكتب مباشرة كتاباً رسمياً جوابياً باللغة العربية الفصحى يتضمن (إلى / الجهة المرسلة، الموضوع، إشارة إلى كتابكم المرقم... ونص الرد الرسمي المناسب مع التقدير). اكتب نص الكتاب الجوابي فقط بدون أي مقدمات أو شروحات."
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `اقرأ هذا الكتاب واكتب الرد الرسمي المناسب له. نوع الجهة: ${body.entityType}، نوع الرد المطلوب: ${body.replyType}`
            },
            {
              type: "image_url",
              image_url: { url: imageUrl }
            }
          ]
        }
      ],
      max_tokens: 800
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
