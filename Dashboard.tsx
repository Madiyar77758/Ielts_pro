import React, { useState, useEffect, useRef } from 'react';
import { Award, BarChart2, BookOpen, User, Send, Activity, Play, Clock, Star, Plus, ArrowLeft, CheckCircle, Loader2, X } from 'lucide-react';
import { AssessmentScores, ChatMessage, Course, Lesson } from './types';
import * as Gemini from './services/geminiService';
import { Button, Card } from './components';

// Initial Mock Courses with real structure
const INITIAL_COURSES: Course[] = [
  { 
      id: 1, 
      title: "IELTS Speaking Mastery", 
      description: "Complete guide to Band 9.0 in Speaking with focus on fluency and idioms.", 
      lessonsCount: 4, 
      totalDuration: "2h 30m", 
      color: "bg-rose-500",
      lessons: [
          { id: '1-1', title: "Part 1: Introduction & Interview", duration: "15m", isCompleted: true },
          { id: '1-2', title: "Part 2: The Long Turn Strategy", duration: "25m", isCompleted: false },
          { id: '1-3', title: "Part 3: Discussion & Abstract Ideas", duration: "30m", isCompleted: false },
          { id: '1-4', title: "Idiomatic Expressions for Band 9", duration: "20m", isCompleted: false },
      ]
  },
  { 
      id: 2, 
      title: "Academic Writing Task 2", 
      description: "Step-by-step essay structures for Argumentative and Problem-Solution topics.", 
      lessonsCount: 4, 
      totalDuration: "3h 15m", 
      color: "bg-amber-500",
      lessons: [
          { id: '2-1', title: "Understanding the Prompt", duration: "20m", isCompleted: false },
          { id: '2-2', title: "Structuring an Argumentative Essay", duration: "45m", isCompleted: false },
          { id: '2-3', title: "Cohesion and Coherence", duration: "30m", isCompleted: false },
          { id: '2-4', title: "Advanced Vocabulary for Essays", duration: "25m", isCompleted: false },
      ]
  },
  { 
      id: 3, 
      title: "Listening Secrets", 
      description: "Learn how to predict answers and avoid common traps in Section 3 & 4.", 
      lessonsCount: 3, 
      totalDuration: "1h 45m", 
      color: "bg-teal-500",
      lessons: [
          { id: '3-1', title: "Map Labeling Techniques", duration: "15m", isCompleted: false },
          { id: '3-2', title: "Multiple Choice Strategies", duration: "20m", isCompleted: false },
          { id: '3-3', title: "Note Completion Hacks", duration: "25m", isCompleted: false },
      ]
  },
  { 
      id: 4, 
      title: "Reading Speed & Accuracy", 
      description: "Techniques for Skimming, Scanning and handling True/False/Not Given questions.", 
      lessonsCount: 3, 
      totalDuration: "2h 00m", 
      color: "bg-indigo-500",
      lessons: [
          { id: '4-1', title: "Skimming vs Scanning", duration: "20m", isCompleted: false },
          { id: '4-2', title: "True / False / Not Given", duration: "35m", isCompleted: false },
          { id: '4-3', title: "Matching Headings", duration: "30m", isCompleted: false },
      ]
  }
];

export const Dashboard = ({ scores }: { scores: AssessmentScores }) => {
    // Chat State
    const [messages, setMessages] = useState<ChatMessage[]>([
        { id: '0', role: 'model', text: "Hi! I'm your IELTS Mentor. I've analyzed your scores. How can I help you today?" }
    ]);
    const [input, setInput] = useState("");
    const [isTyping, setIsTyping] = useState(false);
    const [isChatOpen, setIsChatOpen] = useState(false); // Controls chat drawer
    const chatEndRef = useRef<HTMLDivElement>(null);

    // Course State
    const [courses, setCourses] = useState<Course[]>(INITIAL_COURSES);
    const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
    const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    
    // Add Course Modal State
    const [showAddCourse, setShowAddCourse] = useState(false);
    const [newCourseTopic, setNewCourseTopic] = useState("");

    const scrollToBottom = () => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    useEffect(() => {
        if (isChatOpen) scrollToBottom();
    }, [messages, isChatOpen]);

    // --- Chat Logic ---
    const handleSend = async () => {
        if (!input.trim()) return;
        const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: input };
        setMessages(prev => [...prev, userMsg]);
        setInput("");
        setIsTyping(true);

        const history = messages.map(m => ({ role: m.role, parts: [{ text: m.text }] }));
        const response = await Gemini.sendMentorMessage(history, input);
        
        setIsTyping(false);
        setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'model', text: response }]);
    };

    // --- Course Logic ---

    const handleCreateCourse = async () => {
        if (!newCourseTopic.trim()) return;
        setIsGenerating(true);
        
        const outline = await Gemini.generateCourseCurriculum(newCourseTopic);
        
        if (outline && outline.title) {
            const newCourse: Course = {
                id: Date.now(),
                title: outline.title,
                description: outline.description || "Custom AI Generated Course",
                lessonsCount: outline.lessons?.length || 0,
                totalDuration: "Variable",
                color: "bg-teal-600",
                lessons: outline.lessons?.map((l: any, i: number) => ({
                    id: `${Date.now()}-${i}`,
                    title: l.title,
                    duration: l.duration || "20m",
                    isCompleted: false
                })) || []
            };
            setCourses(prev => [...prev, newCourse]);
            setShowAddCourse(false);
            setNewCourseTopic("");
        }
        setIsGenerating(false);
    };

    const handleOpenLesson = async (lesson: Lesson) => {
        if (!selectedCourse) return;
        
        // If content already exists, just open it
        if (lesson.content) {
            setSelectedLesson(lesson);
            return;
        }

        // Generate content
        setIsGenerating(true);
        const content = await Gemini.generateLessonContent(selectedCourse.title, lesson.title);
        
        const updatedLesson = { ...lesson, content };
        setSelectedLesson(updatedLesson);
        
        // Update local state to cache content
        const updatedCourses = courses.map(c => {
            if (c.id === selectedCourse.id) {
                return {
                    ...c,
                    lessons: c.lessons.map(l => l.id === lesson.id ? updatedLesson : l)
                }
            }
            return c;
        });
        setCourses(updatedCourses);
        // Also update the currently selected course object reference
        setSelectedCourse(updatedCourses.find(c => c.id === selectedCourse.id) || null);
        
        setIsGenerating(false);
    };

    // --- Render Views ---

    const renderCourseList = () => (
        <div className="p-8 overflow-y-auto h-full">
            <header className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Your Learning Path</h1>
                    <p className="text-slate-500">Overall Band Score: <span className="font-bold text-teal-600 text-xl">{scores.overall || "-"}</span></p>
                </div>
                <div className="flex gap-4">
                {Object.entries(scores).map(([key, val]) => (
                    key !== 'overall' && (
                    <div key={key} className="bg-white px-4 py-2 rounded-lg shadow-sm border border-slate-200 text-sm capitalize">
                        {key}: <span className="font-bold">{val || "-"}</span>
                    </div>
                    )
                ))}
                </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-24">
                {courses.map((course) => (
                    <div key={course.id} onClick={() => setSelectedCourse(course)} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md transition-shadow group cursor-pointer relative overflow-hidden">
                        <div className="flex justify-between items-start mb-4 relative z-10">
                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white ${course.color}`}><BookOpen size={24} /></div>
                            <button className="text-slate-300 hover:text-amber-400 transition-colors"><Star size={20} /></button>
                        </div>
                        <h3 className="text-xl font-bold text-slate-900 mb-2 group-hover:text-teal-600 transition-colors relative z-10">{course.title}</h3>
                        <p className="text-slate-600 mb-4 line-clamp-2 relative z-10">{course.description}</p>
                        <div className="flex items-center gap-4 text-sm text-slate-500 border-t border-slate-50 pt-4 relative z-10">
                            <div className="flex items-center gap-1"><Play size={16} /><span>{course.lessonsCount} Lessons</span></div>
                            <div className="flex items-center gap-1"><Clock size={16} /><span>{course.totalDuration}</span></div>
                        </div>
                        <div className={`absolute -right-4 -bottom-4 opacity-5 text-9xl ${course.color.replace('bg-', 'text-')} rotate-12`}>
                            <BookOpen />
                        </div>
                    </div>
                ))}
                
                {/* Add New Course Button */}
                {!showAddCourse ? (
                    <div onClick={() => setShowAddCourse(true)} className="bg-slate-50 rounded-2xl p-6 border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 hover:border-teal-500 hover:text-teal-500 cursor-pointer transition-all min-h-[200px] hover:bg-slate-100">
                        <div className="w-12 h-12 rounded-full bg-white border border-current flex items-center justify-center mb-3 text-2xl transition-transform hover:scale-110"><Plus /></div>
                        <span className="font-medium">Create AI Course</span>
                    </div>
                ) : (
                    <div className="bg-white rounded-2xl p-6 border-2 border-teal-500 shadow-lg flex flex-col justify-center min-h-[200px]">
                        <h3 className="font-bold text-slate-900 mb-2">What do you want to learn?</h3>
                        <input 
                            autoFocus
                            placeholder="e.g., Vocabulary for Environment" 
                            className="w-full border p-3 rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-teal-500"
                            value={newCourseTopic}
                            onChange={(e) => setNewCourseTopic(e.target.value)}
                        />
                        <div className="flex gap-2">
                            <Button onClick={handleCreateCourse} disabled={isGenerating} className="flex-1 py-2 text-sm">
                                {isGenerating ? <Loader2 className="animate-spin" /> : "Generate"}
                            </Button>
                            <Button variant="outline" onClick={() => setShowAddCourse(false)} className="py-2 text-sm">Cancel</Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );

    const renderCourseDetails = () => (
        <div className="flex flex-col h-full bg-white">
            {/* Header */}
            <div className={`p-8 ${selectedCourse?.color} text-white relative overflow-hidden`}>
                <button onClick={() => setSelectedCourse(null)} className="absolute top-6 left-6 p-2 bg-white/20 rounded-full hover:bg-white/30 transition-colors"><ArrowLeft size={20} /></button>
                <div className="mt-8 max-w-2xl mx-auto">
                    <h1 className="text-3xl font-bold mb-2">{selectedCourse?.title}</h1>
                    <p className="text-white/90 text-lg leading-relaxed">{selectedCourse?.description}</p>
                    <div className="flex gap-6 mt-6">
                         <div className="flex items-center gap-2 bg-black/20 px-3 py-1 rounded-full text-sm font-medium"><Play size={16} /> {selectedCourse?.lessonsCount} Lessons</div>
                         <div className="flex items-center gap-2 bg-black/20 px-3 py-1 rounded-full text-sm font-medium"><Clock size={16} /> {selectedCourse?.totalDuration}</div>
                    </div>
                </div>
            </div>
            
            {/* Lessons List */}
            <div className="flex-1 overflow-y-auto p-8 bg-slate-50">
                <div className="max-w-4xl mx-auto space-y-4">
                    {selectedCourse?.lessons.map((lesson, idx) => (
                        <div key={lesson.id} onClick={() => handleOpenLesson(lesson)} 
                             className="bg-white p-5 rounded-xl border border-slate-200 hover:border-teal-500 cursor-pointer shadow-sm hover:shadow-md transition-all group flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg ${lesson.isCompleted ? 'bg-green-100 text-green-600' : 'bg-slate-100 text-slate-500 group-hover:bg-teal-50 group-hover:text-teal-600'}`}>
                                    {lesson.isCompleted ? <CheckCircle size={20} /> : idx + 1}
                                </div>
                                <div>
                                    <h4 className="font-bold text-slate-800 group-hover:text-teal-700">{lesson.title}</h4>
                                    <span className="text-xs text-slate-400 font-mono">{lesson.duration}</span>
                                </div>
                            </div>
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button className="py-2 px-4 text-xs h-auto">Start</Button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );

    const renderLessonView = () => (
        <div className="flex flex-col h-full bg-slate-50">
             <div className="bg-white border-b border-slate-200 p-4 flex items-center justify-between sticky top-0 z-20 shadow-sm">
                 <div className="max-w-5xl mx-auto w-full flex items-center justify-between">
                    <button onClick={() => setSelectedLesson(null)} className="flex items-center gap-2 text-slate-600 hover:text-slate-900 font-medium px-2 py-1 rounded-lg hover:bg-slate-100">
                        <ArrowLeft size={18} /> Back to Course
                    </button>
                    <span className="font-bold text-slate-800 hidden md:block">{selectedLesson?.title}</span>
                    <div className="w-24"></div> 
                 </div>
             </div>
             <div className="flex-1 overflow-y-auto p-8">
                 <Card className="max-w-4xl mx-auto min-h-full shadow-md">
                     <div className="prose prose-slate lg:prose-xl max-w-none">
                         <h1 className="text-4xl font-bold text-slate-900 mb-8">{selectedLesson?.title}</h1>
                         {selectedLesson?.content ? (
                             <div className="whitespace-pre-wrap leading-relaxed text-slate-700">
                                 {selectedLesson.content}
                             </div>
                         ) : (
                             <div className="flex flex-col items-center justify-center py-32 text-slate-400">
                                 <Loader2 size={48} className="animate-spin mb-4 text-teal-500" />
                                 <p className="text-lg">AI Mentor is preparing your lesson material...</p>
                             </div>
                         )}
                         <div className="mt-16 pt-8 border-t border-slate-100 flex justify-center pb-8">
                             <Button onClick={() => setSelectedLesson(null)} className="px-8 py-4 text-lg">Mark Lesson as Complete</Button>
                         </div>
                     </div>
                 </Card>
             </div>
        </div>
    );

    // Main Render Wrapper
    return (
        <div className="flex h-screen bg-slate-100 overflow-hidden relative">
             {/* Sidebar */}
             <div className="w-20 bg-slate-900 flex flex-col items-center py-8 gap-8 text-slate-400 shrink-0 z-30 shadow-xl">
                 <div className="w-10 h-10 bg-teal-500 rounded-lg flex items-center justify-center text-white mb-4"><Award size={24} /></div>
                 <div className="p-3 bg-white/10 rounded-xl text-white cursor-pointer"><BarChart2 /></div>
                 <div className="p-3 hover:bg-white/5 rounded-xl transition-colors cursor-pointer"><BookOpen /></div>
                 <div className="p-3 hover:bg-white/5 rounded-xl transition-colors cursor-pointer"><User /></div>
             </div>

             {/* Main Content Area - Now takes full width */}
             <div className="flex-1 flex overflow-hidden relative">
                 <div className="flex-1 relative w-full">
                    {/* Layered Views */}
                    {selectedLesson ? renderLessonView() : selectedCourse ? renderCourseDetails() : renderCourseList()}
                    
                    {/* Loading Overlay for Course Generation */}
                    {isGenerating && !selectedLesson && (
                        <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center z-50">
                             <Loader2 size={48} className="animate-spin text-teal-600 mb-4" />
                             <p className="font-medium text-slate-600 text-lg">Designing your custom curriculum...</p>
                        </div>
                    )}
                 </div>
             </div>

             {/* Floating Chat Button (FAB) */}
             <button 
                onClick={() => setIsChatOpen(true)}
                className={`fixed bottom-8 right-8 w-16 h-16 bg-indigo-600 text-white rounded-full shadow-2xl shadow-indigo-600/40 flex items-center justify-center transition-all duration-300 hover:scale-105 hover:bg-indigo-700 z-40 ${isChatOpen ? 'translate-x-32 opacity-0' : 'translate-x-0 opacity-100'}`}
             >
                <Activity size={32} />
             </button>

             {/* Chat Drawer */}
             <div className={`fixed inset-y-0 right-0 w-full md:w-[450px] bg-white shadow-2xl transform transition-transform duration-500 cubic-bezier(0.16, 1, 0.3, 1) z-50 flex flex-col border-l border-slate-100 ${isChatOpen ? 'translate-x-0' : 'translate-x-full'}`}>
                 <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-white z-10">
                     <div className="flex items-center gap-3">
                         <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30"><Activity size={20} /></div>
                         <div><h3 className="font-bold text-slate-900">AI Mentor</h3><p className="text-xs text-green-500 flex items-center gap-1 font-medium">● Online</p></div>
                     </div>
                     <button onClick={() => setIsChatOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all">
                        <X size={24} />
                     </button>
                 </div>
                 <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
                     {messages.map((msg) => (
                         <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                             <div className={`max-w-[85%] p-3 rounded-2xl text-sm leading-relaxed ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-br-none shadow-md shadow-indigo-200' : 'bg-white border border-slate-200 text-slate-700 rounded-bl-none shadow-sm'}`}>{msg.text}</div>
                         </div>
                     ))}
                     {isTyping && <div className="text-xs text-slate-400 ml-2 animate-pulse">AI is typing...</div>}
                     <div ref={chatEndRef} />
                 </div>
                 <div className="p-4 border-t border-slate-100 bg-white flex gap-2">
                     <input type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && handleSend()} placeholder="Ask a question..." className="flex-1 bg-slate-100 border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all" />
                     <button onClick={handleSend} className="bg-indigo-600 text-white p-3 rounded-xl hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-200 transform active:scale-95"><Send size={18} /></button>
                 </div>
             </div>
        </div>
    )
}