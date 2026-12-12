export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json();
    const imageUrl = body.imageBase64.startsWith("data:") ? body.imageBase64 : `data:image/jpeg;base64,${body.imageBase64}`;

    // 1. نموذج الرؤية يستخرج البيانات فقط بصيغة JSON
    const visionRes = await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", {
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `استخرج من هذه الوثيقة البيانات الحقيقية المكتوبة فيها فقط بصيغة JSON حصراً دون أي نص إضافي:
{"entity": "اسم الوزارة أو الدائرة المكتوب في الورقة، وإذا لم يوجد اكتب: الجهة المختصة", "subject": "موضوع الطلب أو الكتاب", "num": "رقم الطلب أو العدد", "date": "تاريخ الكتاب", "person": "الاسم الكامل لصاحب الطلب"}`
            },
            {
              type: "image_url",
              image_url: { url: imageUrl }
            }
          ]
        }
      ],
      temperature: 0.0,
      max_tokens: 300
    });

    const rawText = visionRes.response || "";
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    let info = { entity: "الجهة المختصة", subject: "إجابة رسمية", num: "---", date: "---", person: "صاحب العلاقة" };
    if (jsonMatch) {
      try { info = { ...info, ...JSON.parse(jsonMatch[0]) }; } catch (e) {}
    }

    // 2. كود JavaScript يركب الكليشة العراقية الرسمية بدقة 100% دون أي تدخل من النموذج
    const actionText = body.replyType === "reject"
      ? "نعتذر عن الموافقة على الطلب في الوقت الحاضر لأسباب إدارية"
      : body.replyType === "pending"
      ? "نود إعلامكم بإحالة المعاملة إلى القسم المختص للتدقيق وإكمال الإجراءات"
      : "نود إعلامكم بحصول الموافقة الأصولية على الطلب المبين تفاصيله أعلاه";

    const finalReply = `إلى / ${info.entity} / المحترمون
الموضوع / ${info.subject}

تحية طيبة...
إشارة إلى كتابكم المرقم (${info.num}) والمؤرخ في (${info.date}) والخاص بـ (${info.person} - ${info.subject})، ${actionText}، راجين التفضل بالاطلاع واتخاذ ما يلزم أصولياً.

مع التقدير والاحترام...`;

    return new Response(JSON.stringify({ success: true, replyText: finalReply }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (e) {
    return new Response(JSON.stringify({ success: false, error: e.message }), {
      headers: { "Content-Type": "application/json" }
    });
  }
}
