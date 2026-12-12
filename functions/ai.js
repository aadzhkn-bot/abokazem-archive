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
              text: `اقرأ هذه الوثيقة الرسمية بدقة واستخرج المعلومات الموجودة فيها:
1. entity: اسم الوزارة أو الجامعة أو المديرية أو الدائرة المرسلة في الترويسة.
2. subject: موضوع الكتاب الرسمي.
3. num: رقم الكتاب أو العدد (مثل 211).
4. date: تاريخ الكتاب.
5. person: اسم الشخص أو الجهة المعنية في متن الكتاب.
6. reply_body: صغ جملة رد إداري عراقي رسمي ومختصر يناسب موضوع هذا الكتاب (مثلاً: نؤيد لكم صحة صدور الوثيقة المذكورة أعلاه، أو: نود إعلامكم بالموافقة الأصولية على ما ورد في كتابكم).

أجب بصيغة JSON فقط بهذا الشكل:
{"entity":"...","subject":"...","num":"...","date":"...","person":"...","reply_body":"..."}`
            },
            {
              type: "image_url",
              image_url: { url: imageUrl }
            }
          ]
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
      max_tokens: 500
    });

    let info = {
      entity: "الجهة المختصة",
      subject: "إجابة رسمية",
      num: "---",
      date: "---",
      person: "صاحب العلاقة",
      reply_body: "نود إعلامكم بالموافقة الأصولية على الطلب المبين تفاصيله أعلاه حسب الضوابط والتعليمات النافذة"
    };

    try {
      const parsed = typeof visionRes.response === "object" ? visionRes.response : JSON.parse(visionRes.response);
      if (parsed.entity) info.entity = parsed.entity;
      if (parsed.subject) info.subject = parsed.subject;
      if (parsed.num) info.num = parsed.num;
      if (parsed.date) info.date = parsed.date;
      if (parsed.person) info.person = parsed.person;
      if (parsed.reply_body) info.reply_body = parsed.reply_body;
    } catch (e) {
      // في حال رجع كنص عادي نستخرج ما أمكن
      const match = String(visionRes.response).match(/\{[\s\S]*\}/);
      if (match) {
        try { info = { ...info, ...JSON.parse(match[0]) }; } catch (err) {}
      }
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
