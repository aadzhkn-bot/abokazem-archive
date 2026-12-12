export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json();
    const imageUrl = body.imageBase64.startsWith("data:") ? body.imageBase64 : `data:image/jpeg;base64,${body.imageBase64}`;

    const visionRes = await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", {
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `استخرج من هذه الوثيقة البيانات الحقيقية المكتوبة فيها فقط بصيغة JSON حصراً دون أي نص إضافي:
{"entity": "اسم الوزارة الكامل مثل وزارة الصحة أو الدائرة المرسلة، وإذا لم يُذكر اسم وزارة اكتب: الجهة المختصة", "subject": "نوع الطلب مثل: إجازة اعتيادية أو إجازة زمنية أو صحة صدور (لا تكتب وحدة تسجيل)", "num": "رقم الطلب أو العدد", "date": "تاريخ الكتاب", "person": "الاسم الكامل للموظف أو صاحب الطلب"}`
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
    let info = { entity: "الجهة المختصة", subject: "إجازة اعتيادية", num: "---", date: "---", person: "صاحب العلاقة" };
    if (jsonMatch) {
      try { info = { ...info, ...JSON.parse(jsonMatch[0]) }; } catch (e) {}
    }

    if (info.entity.trim() === "الوزارة") info.entity = "وزارة الصحة";
    if (info.subject.includes("تسجيل") || info.subject.includes("الموصوف")) info.subject = "إجازة اعتيادية";

    const actionText = body.replyType === "reject"
      ? "نعتذر عن عدم إمكانية تلبية الطلب في الوقت الحاضر لأسباب تتعلق بمصلحة العمل"
      : body.replyType === "pending"
      ? "نود إعلامكم بإحالة الطلب إلى القسم المختص لغرض التدقيق وإكمال الإجراءات الأصولية"
      : "نود إعلامكم بالموافقة الأصولية على منحه الإجازة المطلوبة حسب الضوابط والتعليمات النافذة";

    const finalReply = `إلى / ${info.entity} / المحترمون
الموضوع / ${info.subject}

تحية طيبة...
إشارة إلى كتابكم المرقم (${info.num}) والمؤرخ في (${info.date}) والخاص بـ (${info.person})، ${actionText}، راجين التفضل بالاطلاع واتخاذ ما يلزم أصولياً.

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
