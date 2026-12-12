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
              text: `اقرأ البيانات من هذه الوثيقة بدقة (اسم الدائرة أو الوزارة، رقم الكتاب أو الطلب، التاريخ، اسم الموظف أو صاحب الطلب، ونوع الطلب)، ثم اكتب كتاباً رسمياً جوابياً بالصيغة الإدارية العراقية التالية حرفياً دون سرد الحقول كقائمة:

إلى / [اكتب اسم الدائرة أو الجهة المرسلة من الورقة، وإذا لم توجد اكتب: الجهة المختصة] / المحترمون
الموضوع / [اكتب موضوع الكتاب مثل: إجازة اعتيادية أو تأييد صحة صدور]

تحية طيبة...
إشارة إلى كتابكم (أو طلبكم) المرقم ([اكتب الرقم]) والمؤرخ في ([اكتب التاريخ]) والخاص بـ ([اكتب اسم الموظف والموضوع باختصار])، ${actionText}، راجين التفضل بالاطلاع واتخاذ ما يلزم أصولياً.

مع التقدير والاحترام...

ملاحظة صارمة: اكتب نص الكتاب الجوابي أعلاه فقط باللغة العربية الفصحى، ولا تكتب أي مقدمات أو قوائم.`
            },
            {
              type: "image_url",
              image_url: { url: imageUrl }
            }
          ]
        }
      ],
      temperature: 0.1,
      max_tokens: 550
    });

    let finalReply = aiRes.response || aiRes.description || "تعذر استخراج النص";

    // تنظيف النص تلقائياً وحذف أي تكرار يظهر بعد الخاتمة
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
