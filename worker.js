export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    if (request.method === "POST") {
      try {
        const body = await request.json();
        const base64Data = body.imageBase64.split(",")[1];
        const binStr = atob(base64Data);
        const imgArray = Array.from(binStr, c => c.charCodeAt(0));

        const visionRes = await env.AI.run("@cf/llava-hf/llava-1.5-7b-hf", {
          image: imgArray,
          prompt: "Extract all Arabic text, document number, date, sender organization, and subject from this official letter.",
          max_tokens: 512
        });

        const extractedText = visionRes.description || "كتاب رسمي وارد";

        const replyRes = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
          messages: [
            { role: "system", content: "أنت سكرتير إداري عراقي محترف. اكتب كتاباً رسمياً جوابياً باللغة العربية يتضمن (إلى / الجهة المرسلة، الموضوع، إشارة إلى كتابكم المرقم... ونص الرد الرسمي المناسب مع التقدير). اكتب نص الكتاب فقط بدون مقدمات." },
            { role: "user", content: `محتوى الكتاب الوارد: ${extractedText}\nنوع الجهة: ${body.entityType}\nنوع الرد: ${body.replyType}` }
          ]
        });

        return new Response(JSON.stringify({ success: true, extracted: extractedText, replyText: replyRes.response }), {
          headers: { ...cors, "Content-Type": "application/json" }
        });
      } catch (e) {
        return new Response(JSON.stringify({ success: false, error: e.message }), {
          status: 500, headers: { ...cors, "Content-Type": "application/json" }
        });
      }
    }
    return new Response("Archive AI Engine Running!", { headers: cors });
  }
};
