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
              text: `أنت موظف أرشفة عراقي دقيق جداً. انظر إلى الصورة المرفقة فقط، واستخرج منها الكلمات المكتوبة فيها حرفياً:
- اسم الوزارة أو الدائرة المكتوب في أعلى الورقة (ممنوع منعاً باتاً كتابة أي وزارة غير موجودة في الصورة، وإذا لم تُذكر وزارة اكتب: الجهة المختصة).
- موضوع الكتاب الحقيقي المكتوب في الورقة (مثل: إجازة اعتيادية، صحة صدور، نقل، مباشرة... ممنوع تخمين مواضيع من خارج الصورة).
- رقم الطلب أو العدد، التاريخ، والاسم الكامل لصاحب الطلب.

ثم اكتب الكتاب الرسمي الجوابي التالي بدون وضع أي نجمات أو رموز تنسيق:

إلى / [الجهة المكتوبة في الصورة] / المحترمون
الموضوع / [الموضوع المكتوب في الصورة]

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
      max_tokens: 550
    });

    let finalReply = (aiRes.response || aiRes.description || "تعذر استخراج النص").replace(/\*\*/g, "");

    if (finalReply.includes("مع التقدير والاحترام...")) {
      finalReply = finalReply.split("مع التقدير والاحترام...")[0] + "مع التقدير والاحترام...";
    } else if (finalReply.includes("Answer:")) {
      finalReply = finalReply.split("Answer:")[0].trim();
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
