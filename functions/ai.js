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
              text: `اقرأ هذه الوثيقة واستخرج البيانات المكتوبة فيها بصيغة JSON فقط:
{
  "entity": "اسم الوزارة أو الجامعة أو الدائرة المرسلة",
  "subject": "موضوع الكتاب الحقيقي (مثلاً: صحة صدور وثيقة تخرج، إجازة اعتيادية، نقل، كتاب شكر)",
  "num": "رقم الكتاب أو العدد",
  "date": "تاريخ الكتاب",
  "person": "الاسم الكامل للشخص المعني في الكتاب",
  "reply_body": "جملة الرد الإداري المناسبة لموضوع الكتاب (مثلاً: نؤيد لكم صحة صدور الوثيقة المذكورة أعلاه كونها صادرة من مؤسستنا أصولياً، أو: نود إعلامكم بالموافقة الأصولية على الطلب المبين أعلاه)"
}`
            },
            {
              type: "image_url",
              image_url: { url: imageUrl }
            }
          ]
        }
      ],
      temperature: 0.1,
      max_tokens: 450
    });

    const rawText = visionRes.response || "";
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    let info = {
      entity: "الجهة المختصة",
      subject: "إجابة رسمية",
      num: "---",
      date: "---",
      person: "صاحب العلاقة",
      reply_body: "نود إعلامكم بالموافقة الأصولية على الطلب المبين تفاصيله أعلاه حسب الضوابط والتعليمات النافذة"
    };

    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.entity) info.entity = parsed.entity;
        if (parsed.subject) info.subject = parsed.subject;
        if (parsed.num) info.num = parsed.num;
        if (parsed.date) info.date = parsed.date;
        if (parsed.person) info.person = parsed.person;
        if (parsed.reply_body) info.reply_body = parsed.reply_body;
      } catch (e) {}
    }

    if (body.replyType === "reject") {
      info.reply_body = "نعتذر عن عدم إمكانية تلبية الطلب في الوقت الحاضر لأسباب تتعلق بمصلحة العمل";
    } else if (body.replyType === "pending") {
      info.reply_body = "نود إعلامكم بإحالة الطلب إلى القسم المختص لغرض التدقيق وإكمال الإجراءات الأصولية";
    }

    const finalReply = `إلى / ${info.entity} / المحترمون
الموضوع / ${info.subject}

تحية طيبة...
إشارة إلى كتابكم المرقم (${info.num}) والمؤرخ في (${info.date}) والخاص بـ (${info.person})، ${info.reply_body}، راجين التفضل بالاطلاع واتخاذ ما يلزم أصولياً.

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
