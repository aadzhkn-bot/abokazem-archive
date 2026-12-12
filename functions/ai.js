export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json();
    const imageUrl = body.imageBase64.startsWith("data:") ? body.imageBase64 : `data:image/jpeg;base64,${body.imageBase64}`;

    const actionText = body.replyType === "reject"
      ? "نعتذر عن الموافقة على الطلب في الوقت الحاضر لأسباب إدارية"
      : body.replyType === "pending"
      ? "نود إعلامكم بإحالة المعاملة إلى القسم المختص للتدقيق وإكمال الإجراءات"
      : "نود إعلامكم بحصول الموافقة الأصولية على الطلب المبين تفاصيله أعلاه";

    const aiRes = await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", {
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `املأ الفراغات في القالب التالي من الصورة المرفقة فقط (إذا لم يُذكر اسم وزارة في الصورة اكتب "الجهة المختصة" ولا تخمن أي وزارة أبداً):

إلى / [اسم الدائرة أو الوزارة الموجودة في الصورة، أو: الجهة المختصة] / المحترمون
الموضوع / [موضوع الطلب الموجود في الصورة]

تحية طيبة...
إشارة إلى كتابكم المرقم ([الرقم]) والمؤرخ في ([التاريخ]) والخاص بـ ([الاسم الكامل والموضوع])، ${actionText}، راجين التفضل بالاطلاع واتخاذ ما يلزم أصولياً.

مع التقدير والاحترام...`
            },
            {
              type: "image_url",
              image_url: { url: imageUrl }
            }
          ]
        }
      ],
      temperature: 0.0,
      max_tokens: 450
    });

    let finalReply = (aiRes.response || aiRes.description || "").replace(/\*\*/g, "");

    // قص أي مقدمات تسبق كلمة "إلى /" تلقائياً
    if (finalReply.includes("إلى /")) {
      finalReply = "إلى /" + finalReply.split("إلى /").slice(1).join("إلى /");
    }

    // قص أي تكرار بعد الخاتمة تلقائياً
    if (finalReply.includes("مع التقدير والاحترام...")) {
      finalReply = finalReply.split("مع التقدير والاحترام...")[0] + "مع التقدير والاحترام...";
    }

    return new Response(JSON.stringify({ success: true, replyText: finalReply.trim() }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (e) {
    return new Response(JSON.stringify({ success: false, error: e.message }), {
      headers: { "Content-Type": "application/json" }
    });
  }
}
