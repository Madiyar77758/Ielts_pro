import { GoogleGenAI, Modality } from "@google/genai";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

// Helper to clean JSON string if MD block is returned
const cleanJson = (text: string) => {
  return text.replace(/```json/g, '').replace(/```/g, '').trim();
};

// --- Static Data for Listening ---

const LISTENING_SCRIPT = `
(Receptionist): Good morning, Northside Community Centre. How can I help you?
(Caller): Hello. I’m interested in joining one of your evening classes.
(Receptionist): Certainly. Which kind of class are you looking for? We have sports, arts, and languages.
(Caller): I’m terrible at sports, so maybe an art class. Do you have painting?
(Receptionist): Yes, we have a Watercolor Painting class. That meets on Tuesdays at 7 pm.
(Caller): Tuesdays are difficult for me. Is there anything else?
(Receptionist): We have a Pottery class. That’s very popular. It starts on Wednesday evenings at 6:30 pm.
(Caller): That sounds good. How much does it cost?
(Receptionist): It’s a 10-week course. The total fee is $150, which includes all materials like clay and glaze.
(Caller): That’s reasonable. Do I need to bring anything?
(Receptionist): Just an apron to protect your clothes. Everything else is provided.
(Caller): Great. Can I register over the phone?
(Receptionist): Yes. I just need your name.
(Caller): It’s Sarah Jenkins. J-E-N-K-I-N-S.
(Receptionist): Thank you, Sarah. And your phone number?
(Caller): 040-123-4567.
(Receptionist): Okay. Payment is due at the first class next week. The instructor's name is Mr. Anderson.
(Caller): Where is the class held?
(Receptionist): It’s in Room 12. That’s on the ground floor, just past the cafeteria.
(Caller): Perfect. Thank you very much.
(Receptionist): You're welcome. See you next Wednesday!
`;

const LISTENING_QUESTIONS = [
    {
        id: 1,
        text: "What type of class is the caller looking for?",
        options: ["Sports", "Art", "Language", "Cooking"],
        correctAnswer: 1
    },
    {
        id: 2,
        text: "Why does the caller reject the Watercolor Painting class?",
        options: ["It is too expensive", "She doesn't like painting", "The day doesn't suit her", "It is full"],
        correctAnswer: 2
    },
    {
        id: 3,
        text: "On which day is the Pottery class held?",
        options: ["Monday", "Tuesday", "Wednesday", "Thursday"],
        correctAnswer: 2
    },
    {
        id: 4,
        text: "What time does the Pottery class start?",
        options: ["6:00 pm", "6:30 pm", "7:00 pm", "7:30 pm"],
        correctAnswer: 1
    },
    {
        id: 5,
        text: "What is included in the $150 fee?",
        options: ["An apron", "Textbooks", "Materials like clay", "Lunch"],
        correctAnswer: 2
    },
    {
        id: 6,
        text: "What does Sarah need to bring?",
        options: ["Clay", "Brushes", "An apron", "Cash only"],
        correctAnswer: 2
    },
    {
        id: 7,
        text: "Who is the instructor?",
        options: ["Mrs. Jenkins", "Mr. Anderson", "Mr. Smith", "The Receptionist"],
        correctAnswer: 1
    },
    {
        id: 8,
        text: "Where is the class located?",
        options: ["Room 12", "Room 20", "Next to the gym", "On the second floor"],
        correctAnswer: 0
    }
];

// --- Generators ---

export const getStaticListeningTest = async (): Promise<{ script: string, questions: any[] }> => {
  return {
      script: LISTENING_SCRIPT,
      questions: LISTENING_QUESTIONS
  };
};

export const generateReadingTest = async (): Promise<{ passage: string, questions: any[] }> => {
  const model = "gemini-3-flash-preview";
  const prompt = `Generate a challenging IELTS Academic Reading passage (approx 600-800 words) about a scientific, historical, or sociological topic.
  Then provide exactly 10 multiple choice questions based on the text.
  
  Output JSON format:
  {
    "passage": "The full academic text...",
    "questions": [
       { "id": 1, "text": "Question?", "options": ["A", "B", "C", "D"], "correctAnswer": 0 },
       ... (total 10 questions)
    ]
  }`;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: { responseMimeType: "application/json" }
  });

  return JSON.parse(cleanJson(response.text || "{}"));
};

export const generateWritingPrompt = async (): Promise<string> => {
  const model = "gemini-3-flash-preview";
  const response = await ai.models.generateContent({
    model,
    contents: "Generate one IELTS Writing Task 2 prompt. Just the prompt text.",
  });
  return response.text || "Discuss the advantages and disadvantages of online education.";
};

// --- Course Generators ---

export const generateCourseCurriculum = async (topic: string): Promise<any> => {
    const model = "gemini-3-flash-preview";
    const prompt = `Create a structured IELTS course outline about: "${topic}".
    Return a JSON object with:
    - title: Creative course title
    - description: Short description
    - lessons: An array of 5-8 lesson objects, each having { "title": "...", "duration": "20m" }
    
    Format:
    {
      "title": "...",
      "description": "...",
      "lessons": [ ... ]
    }`;

    try {
        const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: { responseMimeType: "application/json" }
        });
        return JSON.parse(cleanJson(response.text || "{}"));
    } catch (e) {
        console.error(e);
        return null;
    }
};

export const generateLessonContent = async (courseTitle: string, lessonTitle: string): Promise<string> => {
    const model = "gemini-3-flash-preview";
    const prompt = `Write a comprehensive educational lesson content for an IELTS course.
    Course: ${courseTitle}
    Lesson: ${lessonTitle}
    
    Structure the response in Markdown:
    1. **Introduction**: What we will learn.
    2. **Key Concepts**: Detailed explanation with examples.
    3. **IELTS Tips**: Specific advice for the exam related to this topic.
    4. **Practice Exercise**: A short activity.
    `;

    const response = await ai.models.generateContent({
        model,
        contents: prompt
    });
    return response.text || "Content generation failed.";
};

// --- Evaluators ---

export const evaluateWriting = async (prompt: string, essay: string): Promise<{ score: number, feedback: string }> => {
  const model = "gemini-3-flash-preview";
  const promptText = `Act as an IELTS examiner. Evaluate this essay based on the prompt: "${prompt}".
  Essay: "${essay}"
  Provide a band score (0-9, 0.5 increments) and brief constructive feedback.
  JSON Output: { "score": 6.5, "feedback": "..." }`;

  const response = await ai.models.generateContent({
    model,
    contents: promptText,
    config: { responseMimeType: "application/json" }
  });
  
  return JSON.parse(cleanJson(response.text || '{"score": 5.0, "feedback": "Error parsing result"}'));
};

export const evaluateSpeaking = async (prompt: string, audioBase64: string, mimeType: string): Promise<{ score: number, feedback: string }> => {
  const model = "gemini-2.0-flash-exp";
  
  try {
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          { text: `Act as a strict IELTS examiner. The user was asked: "${prompt}". 
          Evaluate their spoken English response provided in the audio. 
          Focus on Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, and Pronunciation.
          
          Provide a Band Score (0-9, in 0.5 increments) and specific feedback.
          
          JSON format: { "score": number, "feedback": "string" }` },
          {
            inlineData: {
              mimeType: mimeType, 
              data: audioBase64
            }
          }
        ]
      },
      config: {
        responseMimeType: "application/json"
      }
    });
    return JSON.parse(cleanJson(response.text || '{"score": 5.0, "feedback": "Could not analyze audio"}'));
  } catch (e) {
    console.error(e);
    return { score: 5.0, feedback: "Error processing audio. Please try again or check microphone permissions." };
  }
};

// --- TTS Helper ---
export const generateSpeech = async (text: string): Promise<string> => {
    try {
        // Prepare text: remove character names for smoother reading
        const cleanText = text.replace(/\(.*\):/g, ''); 
        
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts", 
            contents: [{ parts: [{ text: cleanText }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: 'Kore' },
                    },
                },
            },
        });
        
        const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!audioData) return "";
        return audioData;
    } catch (e) {
        console.warn("TTS Error, will fallback to browser TTS", e);
        return "";
    }
}

// --- Mentor Chat ---

export const sendMentorMessage = async (history: {role: string, parts: {text: string}[]}[], message: string): Promise<string> => {
    const chat = ai.chats.create({
        model: 'gemini-3-flash-preview',
        history: history,
        config: {
            systemInstruction: "You are an expert IELTS Mentor. Keep answers concise, encouraging, and helpful."
        }
    });
    const result = await chat.sendMessage({ message });
    return result.text || "I'm having trouble connecting right now.";
}