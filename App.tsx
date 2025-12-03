import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, AppView, QuizConfig, Question, StudentResult } from './types';
import { AdminPanel } from './components/AdminPanel';
import { generateLocalQuestions } from './services/geminiService';
import { sendToGoogleSheet } from './services/sheetsService';

const INITIAL_STATE: AppState = {
  classes: ['1А', '2А', '2Б', '3А', '3Б', '4А', '5А'],
  results: [],
  config: {
    questionCount: 50,
    minNumber: 2,
    maxNumber: 9,
    timeLimitMinutes: 10,
    useAiGeneration: false,
    googleScriptUrl: ''
  },
  customQuestions: []
};

// --- Helper Components ---

const Header = () => (
  <header className="bg-blue-900 text-white shadow-md sticky top-0 z-50">
    <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
      <div className="flex items-center space-x-3">
        <div className="bg-white text-blue-900 font-bold rounded-full w-10 h-10 flex items-center justify-center text-lg">IP</div>
        <h1 className="text-xl font-bold tracking-tight">Intellect Pro School</h1>
      </div>
      <div className="text-sm opacity-80 hidden sm:block">Проверка таблицы умножения</div>
    </div>
  </header>
);

const WelcomeScreen = ({ onSelectRole }: { onSelectRole: (role: 'student' | 'admin') => void }) => (
  <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
    <div className="bg-white p-10 rounded-2xl shadow-xl text-center max-w-lg w-full transform transition hover:scale-105 duration-300">
      <h2 className="text-3xl font-bold text-slate-800 mb-2">Добро пожаловать!</h2>
      <p className="text-slate-500 mb-8">Выберите режим входа в систему</p>
      
      <div className="space-y-4">
        <button 
          onClick={() => onSelectRole('student')}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-4 px-6 rounded-xl shadow-md transition flex items-center justify-center gap-3 text-lg"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
          Я Ученик
        </button>
        
        <button 
          onClick={() => onSelectRole('admin')}
          className="w-full bg-white hover:bg-slate-50 text-slate-700 border-2 border-slate-200 font-semibold py-4 px-6 rounded-xl shadow-sm transition flex items-center justify-center gap-3 text-lg"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          Администратор
        </button>
      </div>
    </div>
  </div>
);

const Quiz = ({ 
  questions, 
  timeLimit, 
  onComplete 
}: { 
  questions: Question[], 
  timeLimit: number, 
  onComplete: (answers: { questionId: string; userAnswer: number; isCorrect: boolean }[], timeTaken: number) => void 
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<{ questionId: string; userAnswer: number; isCorrect: boolean }[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [timeLeft, setTimeLeft] = useState(timeLimit * 60);
  const startTime = useRef(Date.now());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit(); // Auto submit
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNext = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputValue) return;

    const val = parseInt(inputValue);
    const currentQ = questions[currentIndex];
    const isCorrect = val === currentQ.correctAnswer;

    const newAnswers = [...answers, { questionId: currentQ.id, userAnswer: val, isCorrect }];
    setAnswers(newAnswers);
    setInputValue('');

    if (currentIndex < questions.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      onComplete(newAnswers, Math.floor((Date.now() - startTime.current) / 1000));
    }
  };

  const handleSubmit = () => {
    // If time runs out or manual force submit
    onComplete(answers, Math.floor((Date.now() - startTime.current) / 1000));
  };

  const progress = ((currentIndex) / questions.length) * 100;

  if (timeLeft === 0) return <div className="text-center text-xl mt-10 font-bold">Время вышло! Сохранение...</div>;

  return (
    <div className="max-w-2xl mx-auto mt-10 p-4">
      <div className="flex justify-between items-center mb-6 text-slate-600 font-medium">
        <span>Вопрос {currentIndex + 1} из {questions.length}</span>
        <span className={`px-3 py-1 rounded-full ${timeLeft < 60 ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>
          {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
        </span>
      </div>
      
      <div className="w-full bg-slate-200 h-2 rounded-full mb-8">
        <div className="bg-blue-600 h-2 rounded-full transition-all duration-300" style={{ width: `${progress}%` }}></div>
      </div>

      <div className="bg-white p-12 rounded-2xl shadow-lg text-center">
        <div className="text-6xl font-bold text-slate-800 mb-8">
          {questions[currentIndex].factorA} × {questions[currentIndex].factorB} = ?
        </div>
        
        <form onSubmit={handleNext} className="flex flex-col items-center">
          <input
            ref={inputRef}
            type="number"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            className="text-4xl text-center w-48 p-4 border-2 border-slate-300 rounded-xl focus:border-blue-500 focus:outline-none mb-6 bg-white text-slate-900"
            autoFocus
          />
          <button 
            type="submit" 
            className="bg-blue-600 text-white text-xl font-semibold py-3 px-12 rounded-xl hover:bg-blue-700 transition transform active:scale-95"
          >
            {currentIndex === questions.length - 1 ? 'Завершить' : 'Ответить'}
          </button>
        </form>
      </div>
    </div>
  );
};

// --- Main App Component ---

function App() {
  const [state, setState] = useState<AppState>(() => {
    const saved = localStorage.getItem('intellectProState');
    return saved ? JSON.parse(saved) : INITIAL_STATE;
  });
  
  const [view, setView] = useState<AppView>(AppView.WELCOME);
  
  // Student Login State
  const [studentName, setStudentName] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [activeQuestions, setActiveQuestions] = useState<Question[]>([]);
  
  // Admin Login State
  const [adminPassword, setAdminPassword] = useState('');
  
  // Current Quiz Result
  const [currentResult, setCurrentResult] = useState<StudentResult | null>(null);
  const [uploadingToSheet, setUploadingToSheet] = useState(false);

  useEffect(() => {
    localStorage.setItem('intellectProState', JSON.stringify(state));
  }, [state]);

  const startQuiz = () => {
    if (!studentName || !selectedClass) {
      alert("Пожалуйста, введите имя и выберите класс");
      return;
    }

    let questionsToUse: Question[] = [];

    if (state.customQuestions.length > 0) {
      // Use Admin generated/imported questions
      questionsToUse = [...state.customQuestions];
    } else {
      // Auto generate locally if no custom set
      questionsToUse = generateLocalQuestions(state.config.questionCount, state.config.minNumber, state.config.maxNumber);
    }

    // Shuffle questions for this student
    questionsToUse = questionsToUse.sort(() => Math.random() - 0.5);
    
    // Ensure we respect the count limit even if custom list is longer
    questionsToUse = questionsToUse.slice(0, state.config.questionCount);

    setActiveQuestions(questionsToUse);
    setView(AppView.QUIZ);
  };

  const handleQuizComplete = async (answers: { questionId: string; userAnswer: number; isCorrect: boolean }[], timeTaken: number) => {
    const score = answers.filter(a => a.isCorrect).length;
    const result: StudentResult = {
      id: Date.now().toString(),
      studentName,
      className: selectedClass,
      score,
      totalQuestions: state.config.questionCount,
      timeTakenSeconds: timeTaken,
      date: new Date().toISOString(),
      answers
    };

    setCurrentResult(result);
    
    // Save locally
    setState(prev => ({
      ...prev,
      results: [result, ...prev.results]
    }));
    
    setView(AppView.QUIZ_RESULT);

    // Save to Google Sheet if configured
    if (state.config.googleScriptUrl) {
      setUploadingToSheet(true);
      await sendToGoogleSheet(result, state.config.googleScriptUrl);
      setUploadingToSheet(false);
    }
  };

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPassword === 'admin') { // Hardcoded for demo
      setView(AppView.ADMIN_DASHBOARD);
    } else {
      alert("Неверный пароль (пробуйте 'admin')");
    }
  };

  const updateState = (newState: Partial<AppState>) => {
    setState(prev => ({ ...prev, ...newState }));
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      <Header />
      
      {view === AppView.WELCOME && (
        <WelcomeScreen 
          onSelectRole={(role) => setView(role === 'student' ? AppView.STUDENT_LOGIN : AppView.ADMIN_LOGIN)} 
        />
      )}

      {view === AppView.STUDENT_LOGIN && (
        <div className="max-w-md mx-auto mt-16 p-8 bg-white rounded-2xl shadow-xl">
          <h2 className="text-2xl font-bold text-center mb-6 text-slate-800">Вход для ученика</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">ФИО Ученика</label>
              <input 
                type="text" 
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Иванов Иван"
                className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white text-slate-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Класс</label>
              <select 
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white text-slate-900"
              >
                <option value="">Выберите класс</option>
                {state.classes.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <button 
              onClick={startQuiz}
              className="w-full bg-blue-600 text-white font-bold py-3 rounded-lg hover:bg-blue-700 transition mt-4"
            >
              Начать тест
            </button>
            <button 
              onClick={() => setView(AppView.WELCOME)}
              className="w-full text-slate-500 text-sm hover:text-slate-700"
            >
              Назад
            </button>
          </div>
        </div>
      )}

      {view === AppView.QUIZ && (
        <Quiz 
          questions={activeQuestions} 
          timeLimit={state.config.timeLimitMinutes} 
          onComplete={handleQuizComplete} 
        />
      )}

      {view === AppView.QUIZ_RESULT && currentResult && (
        <div className="flex flex-col items-center justify-center min-h-[80vh]">
          <div className="bg-white p-10 rounded-2xl shadow-xl text-center max-w-lg w-full">
            <div className="mb-6">
              {currentResult.score === currentResult.totalQuestions ? (
                <div className="text-6xl mb-4">🏆</div>
              ) : (
                <div className="text-6xl mb-4">👍</div>
              )}
              <h2 className="text-3xl font-bold text-slate-800">Тест завершен!</h2>
            </div>
            
            <div className="bg-slate-50 p-6 rounded-xl mb-8">
              <div className="text-sm text-slate-500 uppercase tracking-wide font-semibold mb-2">Ваш результат</div>
              <div className="text-5xl font-bold text-blue-600 mb-2">
                {currentResult.score} <span className="text-2xl text-slate-400">/ {currentResult.totalQuestions}</span>
              </div>
              <p className="text-slate-500">
                Время: {Math.floor(currentResult.timeTakenSeconds / 60)}м {currentResult.timeTakenSeconds % 60}с
              </p>
            </div>

            {state.config.googleScriptUrl && (
              <div className="mb-6">
                {uploadingToSheet ? (
                  <span className="text-blue-600 flex items-center justify-center gap-2">
                     <svg className="animate-spin h-4 w-4 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                     Отправка в Google Таблицу...
                  </span>
                ) : (
                  <span className="text-green-600 text-sm font-medium">✓ Результат сохранен в облако</span>
                )}
              </div>
            )}

            <button 
              onClick={() => {
                setStudentName('');
                setSelectedClass('');
                setView(AppView.WELCOME);
              }}
              className="bg-slate-800 text-white font-semibold py-3 px-8 rounded-lg hover:bg-slate-900 transition"
            >
              На главную
            </button>
          </div>
        </div>
      )}

      {view === AppView.ADMIN_LOGIN && (
        <div className="max-w-md mx-auto mt-20 p-8 bg-white rounded-2xl shadow-xl border-t-4 border-slate-800">
          <h2 className="text-2xl font-bold text-center mb-6 text-slate-800">Вход Администратора</h2>
          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Пароль</label>
              <input 
                type="password" 
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-500 outline-none bg-white text-slate-900"
              />
            </div>
            <button 
              type="submit"
              className="w-full bg-slate-800 text-white font-bold py-3 rounded-lg hover:bg-slate-900 transition"
            >
              Войти
            </button>
            <button 
              type="button"
              onClick={() => setView(AppView.WELCOME)}
              className="w-full text-slate-500 text-sm hover:text-slate-700"
            >
              Назад
            </button>
          </form>
        </div>
      )}

      {view === AppView.ADMIN_DASHBOARD && (
        <AdminPanel 
          state={state} 
          updateState={updateState} 
          navigate={setView} 
        />
      )}
    </div>
  );
}

export default App;