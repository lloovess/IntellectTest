import { GoogleGenAI, Type } from "@google/genai";
import { Question, StudentResult } from "../types";

const apiKey = process.env.API_KEY || ''; // Ensure API_KEY is set in environment

export const generateMathQuestions = async (count: number, min: number, max: number): Promise<Question[]> => {
  if (!apiKey) {
    console.warn("No API Key found, falling back to local generation");
    return generateLocalQuestions(count, min, max);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const model = 'gemini-2.5-flash';

    const prompt = `Generate ${count} multiplication problems. 
    The factors should be between ${min} and ${max}. 
    Ensure a good distribution of difficulty. 
    Return a JSON array of objects with 'factorA', 'factorB'.`;

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              factorA: { type: Type.NUMBER },
              factorB: { type: Type.NUMBER },
            },
            required: ['factorA', 'factorB']
          }
        }
      }
    });

    const rawData = JSON.parse(response.text || '[]');
    
    return rawData.map((item: any, index: number) => ({
      id: `q-${Date.now()}-${index}`,
      factorA: item.factorA,
      factorB: item.factorB,
      correctAnswer: item.factorA * item.factorB
    }));

  } catch (error) {
    console.error("Gemini generation failed", error);
    return generateLocalQuestions(count, min, max);
  }
};

export const analyzeClassResults = async (results: StudentResult[], className: string): Promise<string> => {
    if (!apiKey) return "Требуется API ключ для анализа.";
    
    const ai = new GoogleGenAI({ apiKey });
    
    // Aggregate data for the prompt
    const totalStudents = results.length;
    const avgScore = results.reduce((acc, r) => acc + r.score, 0) / totalStudents;
    const prompt = `Проанализируй результаты теста по таблице умножения для класса ${className}.
    Всего учеников: ${totalStudents}
    Средний балл: ${avgScore.toFixed(2)}
    Данные (баллы и время в секундах): ${JSON.stringify(results.map(r => ({ score: r.score, time: r.timeTakenSeconds })))}
    
    Напиши краткий, ободряющий, профессиональный отчет для завуча об успеваемости класса.
    Обязательно используй Русский язык.
    Выдели сильные и слабые стороны, дай рекомендации.`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt
        });
        return response.text || "Анализ не сгенерирован.";
    } catch (e) {
        return "Не удалось сгенерировать анализ.";
    }
}

// Fallback if AI fails or no key
export const generateLocalQuestions = (count: number, min: number, max: number): Question[] => {
  const questions: Question[] = [];
  for (let i = 0; i < count; i++) {
    const factorA = Math.floor(Math.random() * (max - min + 1)) + min;
    const factorB = Math.floor(Math.random() * (max - min + 1)) + min;
    questions.push({
      id: `local-${i}-${Date.now()}`,
      factorA,
      factorB,
      correctAnswer: factorA * factorB
    });
  }
  return questions;
};