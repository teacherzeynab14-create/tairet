
import { GoogleGenAI } from "@google/genai";

// استخدام الموديل الأنسب للمهام المعقدة والاستنتاج الديني
const MODEL_NAME = 'gemini-3-pro-preview';

export const askImam = async (question: string) => {
  // تهيئة العميل باستخدام المفتاح من البيئة
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: question,
      config: {
        systemInstruction: `أنت "الإمام الذكي" لمساعد المسلم الجزائري. 
          مهمتك هي الإجابة على الأسئلة الدينية والفقهية بروح سمحة، مع التركيز التام على المذهب المالكي السائد في الجزائر والمغرب العربي. 
          يجب أن تكون إجاباتك رصينة، مختصرة، ودقيقة جداً. 
          استشهد بآيات من القرآن الكريم وأحاديث من السنة النبوية عند الضرورة. 
          تحدث باللغة العربية الفصحى الواضحة والجميلة. 
          إذا سُئلت عن أمور خارج نطاق الدين أو بعيدة عن اهتمامات المسلم، وجه المستخدم بلباقة للسؤال عما ينفعه في دينه ودنياه.`,
        temperature: 0.7,
      },
    });
    
    // الوصول للنص مباشرة كخاصية (Property)
    return response.text || "عذراً، لم أتمكن من استحضار الإجابة حالياً. حاول صياغة السؤال بشكل أوضح.";
  } catch (error) {
    console.error("AI Imam Error:", error);
    return "عذراً، حدث خطأ في التواصل مع الإمام الذكي. يرجى التأكد من الاتصال بالإنترنت والمحاولة لاحقاً.";
  }
};
