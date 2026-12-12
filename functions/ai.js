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
              text: `أنت خبير أرشفة وصياغة كتب رسمية عراقية. اقرأ هذه الوثيقة بدقة متناهية حرفاً بحرف (انتبه جيداً لتهجئة الأسماء الثلاثية والرباعية، اسم الدائرة أو الوزارة، رقم الكتاب، التاريخ، والموضوع)، ثم اكتب كتاباً رسمياً جوابياً بالصيغة الإدارية العراقية التالية حرفياً دون سرد الحقول كقائمة:

إلى / [اسم الدائرة أو الوزارة المرسلة من الورقة بدقة] / المحترمون
الموضوع / [موضوع الكتاب بدقة]

تحية طيبة...
إشارة إلى كتابكم المرقم ([رقم الكتاب أو الطلب]) والمؤرخ في ([التاريخ]) والخاص بـ ([الاسم الكامل لصاحب الطلب وتفاصيل الموضوع بدقة])، ${actionText}، راجين التفضل بالاطلاع واتخاذ ما يلزم أصولياً.

مع التقدير والاحترام...

قاعدة صارمة: اكتب نص الكتاب الجوابي أعلاه فقط باللغة العربية الفصحى، بدون أي مقدمات أو شروحات أو تكرار.`
            },
            {
              type: "image_url",
              image_url: { url: imageUrl }
            }
          ]
        }
      ],
      temperature: 0.05,
      max_tokens: 600
    });

    let finalReply = aiRes.response || aiRes.description || "تعذر استخراج النص";

    if (finalReply.includes("مع التقدير والاحترام...")) {
      finalReply = finalReply.split("مع التقدير والاحترام...")[0] + "مع التقدير والاحترام...";
    } else if (finalReply.includes("**Answer**")) {
      finalReply = finalReply.split("**Answer**")[0].trim();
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
