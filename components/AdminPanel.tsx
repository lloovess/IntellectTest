import React, { useState, useEffect } from 'react';
import { AppState, AppView, QuizConfig, Question, StudentResult } from '../types';
import { generateMathQuestions, analyzeClassResults } from '../services/geminiService';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface AdminPanelProps {
  state: AppState;
  updateState: (newState: Partial<AppState>) => void;
  navigate: (view: AppView) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ state, updateState, navigate }) => {
  const [activeTab, setActiveTab] = useState<'config' | 'results' | 'classes'>('config');
  const [loading, setLoading] = useState(false);
  const [newClass, setNewClass] = useState('');
  const [aiAnalysis, setAiAnalysis] = useState<string>('');
  const [analyzingClass, setAnalyzingClass] = useState<string>('');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string | null>(null);

  // Local state for form to avoid constant re-renders of parent
  const [localConfig, setLocalConfig] = useState<QuizConfig>(state.config);
  const [showScriptHelp, setShowScriptHelp] = useState(false);

  const handleSaveConfig = () => {
    updateState({ config: localConfig });
    alert("Настройки сохранены!");
  };

  const handleGenerateQuestions = async () => {
    setLoading(true);
    const questions = await generateMathQuestions(
      localConfig.questionCount,
      localConfig.minNumber,
      localConfig.maxNumber
    );
    updateState({ customQuestions: questions });
    setLoading(false);
    // Alert removed, UI will show preview instead
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      // Expect CSV format: factorA,factorB or factorA;factorB
      const lines = text.split('\n');
      const importedQuestions: Question[] = [];
      
      lines.forEach((line, idx) => {
        // Support both comma and semicolon for import flexibility
        const separator = line.includes(';') ? ';' : ',';
        const [a, b] = line.split(separator).map(num => parseInt(num.trim()));
        if (!isNaN(a) && !isNaN(b)) {
          importedQuestions.push({
            id: `imported-${idx}`,
            factorA: a,
            factorB: b,
            correctAnswer: a * b
          });
        }
      });

      if (importedQuestions.length > 0) {
        updateState({ customQuestions: importedQuestions });
        alert(`Импортировано ${importedQuestions.length} примеров.`);
      } else {
        alert("Не удалось распознать примеры. Используйте формат: число1,число2");
      }
    };
    reader.readAsText(file);
  };

  const handleAddClass = () => {
    if (newClass && !state.classes.includes(newClass)) {
      updateState({ classes: [...state.classes, newClass].sort() });
      setNewClass('');
    }
  };

  const handleDeleteClass = (cls: string) => {
    updateState({ classes: state.classes.filter(c => c !== cls) });
  };

  const exportToCSV = () => {
    // Changed delimiter to semicolon (;) for better Excel compatibility in Russian locale
    const headers = ["ФИО", "Класс", "Результат", "Всего", "Время (сек)", "Дата"];
    
    const dataToExport = selectedClassFilter 
      ? state.results.filter(r => r.className === selectedClassFilter) 
      : state.results;

    const rows = dataToExport.map(r => 
      `"${r.studentName}";"${r.className}";'${r.score}";'${r.totalQuestions}";"${formatTime(r.timeTakenSeconds)}";"${new Date(r.date).toLocaleDateString()}"`
    );
    
    // Add BOM (\uFEFF) for Excel to recognize UTF-8 Cyrillic
    const csvContent = "\uFEFF" + [headers.join(';'), ...rows].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `results_intellect_pro${selectedClassFilter ? '_' + selectedClassFilter : ''}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatTime = (seconds: number): string => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const runAnalysis = async (className: string) => {
    if (!className) return;
    setAnalyzingClass(className);
    setLoading(true);
    const classResults = state.results.filter(r => r.className === className);
    const analysis = await analyzeClassResults(classResults, className);
    setAiAnalysis(analysis);
    setLoading(false);
  };

  const handleChartClick = (data: any) => {
    if (data && data.activePayload && data.activePayload.length > 0) {
      const clickedClass = data.activePayload[0].payload.name;
      setSelectedClassFilter(clickedClass === selectedClassFilter ? null : clickedClass);
    }
  };

  // Charts Data Preparation
  const chartData = state.classes.map(cls => {
    const classResults = state.results.filter(r => r.className === cls);
    const avgScore = classResults.length ? classResults.reduce((a, b) => a + b.score, 0) / classResults.length : 0;
    return { name: cls, avgScore: Math.round(avgScore * 10) / 10, count: classResults.length };
  });

  const filteredResults = selectedClassFilter
    ? state.results.filter(r => r.className === selectedClassFilter)
    : state.results;

  return (
    <div className="max-w-6xl mx-auto p-6 bg-white rounded-xl shadow-lg mt-8">
      <div className="flex justify-between items-center mb-8 border-b pb-4">
        <h2 className="text-2xl font-bold text-slate-800">Панель Администратора - Intellect Pro</h2>
        <button 
          onClick={() => navigate(AppView.WELCOME)}
          className="text-sm text-red-600 hover:text-red-800 font-medium"
        >
          Выйти
        </button>
      </div>

      <div className="flex space-x-4 mb-6">
        <button 
          onClick={() => setActiveTab('config')} 
          className={`px-4 py-2 rounded-lg font-medium transition ${activeTab === 'config' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
        >
          Настройки теста
        </button>
        <button 
          onClick={() => setActiveTab('classes')} 
          className={`px-4 py-2 rounded-lg font-medium transition ${activeTab === 'classes' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
        >
          Управление Классами
        </button>
        <button 
          onClick={() => setActiveTab('results')} 
          className={`px-4 py-2 rounded-lg font-medium transition ${activeTab === 'results' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
        >
          Результаты
        </button>
      </div>

      {activeTab === 'config' && (
        <div className="grid grid-cols-1 gap-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Left Column: Settings */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-slate-700">Параметры генерации</h3>
              
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Количество примеров</label>
                <input 
                  type="number" 
                  value={localConfig.questionCount}
                  onChange={e => setLocalConfig({...localConfig, questionCount: Number(e.target.value)})}
                  className="w-full p-2 border border-slate-300 rounded bg-white text-slate-900 focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">Мин. число</label>
                  <input 
                    type="number" 
                    value={localConfig.minNumber}
                    onChange={e => setLocalConfig({...localConfig, minNumber: Number(e.target.value)})}
                    className="w-full p-2 border border-slate-300 rounded bg-white text-slate-900 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">Макс. число</label>
                  <input 
                    type="number" 
                    value={localConfig.maxNumber}
                    onChange={e => setLocalConfig({...localConfig, maxNumber: Number(e.target.value)})}
                    className="w-full p-2 border border-slate-300 rounded bg-white text-slate-900 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Время на тест (минуты)</label>
                <input 
                  type="number" 
                  value={localConfig.timeLimitMinutes}
                  onChange={e => setLocalConfig({...localConfig, timeLimitMinutes: Number(e.target.value)})}
                  className="w-full p-2 border border-slate-300 rounded bg-white text-slate-900 focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="border-t pt-4 mt-4">
                <h4 className="text-md font-semibold text-slate-700 mb-2">Google Таблицы (Облако)</h4>
                <label className="block text-sm font-medium text-slate-600 mb-1">URL веб-приложения Script</label>
                <input 
                  type="text" 
                  value={localConfig.googleScriptUrl || ''}
                  onChange={e => setLocalConfig({...localConfig, googleScriptUrl: e.target.value})}
                  placeholder="https://script.google.com/macros/s/..."
                  className="w-full p-2 border border-slate-300 rounded bg-white text-slate-900 focus:ring-2 focus:ring-blue-500 text-xs"
                />
                <button 
                  onClick={() => setShowScriptHelp(!showScriptHelp)}
                  className="text-xs text-blue-600 underline mt-1 hover:text-blue-800"
                >
                  {showScriptHelp ? "Скрыть инструкцию" : "Как настроить Google таблицу?"}
                </button>
                
                {showScriptHelp && (
                  <div className="mt-2 bg-slate-100 p-3 rounded text-xs text-slate-700 border border-slate-200">
                    <p className="mb-2 font-bold">Инструкция:</p>
                    <ol className="list-decimal pl-4 space-y-1">
                      <li>Создайте новую Google Таблицу.</li>
                      <li>Перейдите: <strong>Расширения &gt; Apps Script</strong>.</li>
                      <li>Удалите весь код и вставьте код ниже.</li>
                      <li>Нажмите <strong>Начать развертывание &gt; Новое развертывание</strong>.</li>
                      <li>Выберите тип: <strong>Веб-приложение</strong>.</li>
                      <li>Уровень доступа: <strong>Все (Anyone)</strong>.</li>
                      <li>Нажмите "Начать развертывание", скопируйте <strong>URL веб-приложения</strong> и вставьте сюда.</li>
                    </ol>
                    <div className="mt-2 bg-slate-800 text-slate-200 p-2 rounded overflow-x-auto">
                      <pre>{`function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);
  sheet.appendRow([
    data.studentName, 
    data.className, 
    data.score, 
    data.totalQuestions, 
    data.timeTaken, 
    data.date
  ]);
  return ContentService.createTextOutput("Success");
}`}</pre>
                    </div>
                  </div>
                )}
              </div>

              <button 
                onClick={handleSaveConfig}
                className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 transition mt-4"
              >
                Сохранить настройки
              </button>
            </div>

            {/* Right Column: Generation/Import */}
            <div className="space-y-6 border-l pl-0 md:pl-8 border-slate-200">
              <div>
                <h3 className="text-lg font-semibold text-slate-700 mb-2">Создание теста</h3>
                <p className="text-sm text-slate-500 mb-4">
                  Сгенерируйте новые примеры с помощью AI или загрузите CSV файл.
                </p>
                <button 
                  onClick={handleGenerateQuestions}
                  disabled={loading}
                  className="w-full bg-indigo-600 text-white py-2 rounded hover:bg-indigo-700 transition mb-3 flex justify-center items-center"
                >
                  {loading ? 'Генерация...' : 'Сгенерировать примеры (Gemini AI)'}
                </button>
                
                <div className="relative border-2 border-dashed border-slate-300 rounded-lg p-4 text-center hover:bg-slate-50 transition group">
                  <input 
                    type="file" 
                    accept=".csv,.txt"
                    onChange={handleFileUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <div className="text-slate-600 group-hover:text-blue-600">
                    <span className="font-medium">Нажмите для загрузки файла</span>
                  </div>
                </div>
                <div className="mt-2 text-xs text-slate-500 bg-slate-100 p-2 rounded">
                  <strong>Формат файла (.csv, .txt):</strong><br/>
                  Каждая строка: <code>число1,число2</code><br/>
                  Пример:<br/>
                  <code>5,6</code><br/>
                  <code>7,8</code>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Section: Questions Preview */}
          <div className="border-t pt-6 mt-2">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-slate-700">Предпросмотр вопросов</h3>
              <span className="text-sm text-slate-500">
                {state.customQuestions.length > 0 
                  ? `Всего вопросов: ${state.customQuestions.length}`
                  : 'Режим: Случайная генерация для каждого ученика'}
              </span>
            </div>

            {state.customQuestions.length > 0 ? (
               <div className="overflow-y-auto max-h-64 border rounded bg-slate-50">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-100 sticky top-0">
                    <tr>
                      <th className="px-4 py-2 text-left text-slate-600">#</th>
                      <th className="px-4 py-2 text-left text-slate-600">Пример</th>
                      <th className="px-4 py-2 text-left text-slate-600">Ответ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.customQuestions.map((q, index) => (
                      <tr key={q.id} className="border-t border-slate-200 hover:bg-slate-100">
                        <td className="px-4 py-2 text-slate-500">{index + 1}</td>
                        <td className="px-4 py-2 font-mono font-medium">{q.factorA} × {q.factorB}</td>
                        <td className="px-4 py-2 text-green-600 font-bold">{q.correctAnswer}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="bg-yellow-50 border border-yellow-200 rounded p-6 text-center">
                <p className="text-yellow-800 font-medium mb-1">Фиксированный список вопросов пуст.</p>
                <p className="text-yellow-700 text-sm">
                  Система будет генерировать случайные примеры в диапазоне от {localConfig.minNumber} до {localConfig.maxNumber} для каждого ученика индивидуально.
                  <br/>
                  Чтобы задать единый тест для всех, нажмите "Сгенерировать примеры" или загрузите файл выше.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'classes' && (
        <div className="max-w-md">
           <h3 className="text-lg font-semibold text-slate-700 mb-4">Список классов</h3>
           <div className="flex space-x-2 mb-4">
             <input 
              type="text" 
              placeholder="Например: 5Б" 
              value={newClass}
              onChange={e => setNewClass(e.target.value)}
              className="flex-1 p-2 border border-slate-300 rounded bg-white text-slate-900 focus:ring-2 focus:ring-blue-500"
             />
             <button 
              onClick={handleAddClass}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
             >
               Добавить
             </button>
           </div>
           <ul className="divide-y divide-slate-200 border rounded">
             {state.classes.map(cls => (
               <li key={cls} className="p-3 flex justify-between items-center hover:bg-slate-50">
                 <span className="font-medium text-slate-700">{cls}</span>
                 <button onClick={() => handleDeleteClass(cls)} className="text-red-500 hover:text-red-700">Удалить</button>
               </li>
             ))}
             {state.classes.length === 0 && <li className="p-3 text-slate-500 text-center">Нет добавленных классов</li>}
           </ul>
        </div>
      )}

      {activeTab === 'results' && (
        <div className="space-y-8">
           <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-slate-700">
                {selectedClassFilter ? `Результаты класса ${selectedClassFilter}` : 'Общие результаты по школе'}
              </h3>
              <div className="flex gap-2">
                {selectedClassFilter && (
                   <button 
                    onClick={() => setSelectedClassFilter(null)}
                    className="bg-slate-200 text-slate-700 px-3 py-2 rounded hover:bg-slate-300"
                  >
                    Сбросить фильтр
                  </button>
                )}
                <button 
                  onClick={exportToCSV}
                  className="bg-green-600 text-white px-4 py-2 rounded flex items-center gap-2 hover:bg-green-700 shadow-sm"
                >
                  <span>Скачать Excel (CSV)</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                </button>
              </div>
           </div>
           
           <p className="text-sm text-slate-500 italic">Нажмите на столбец диаграммы, чтобы отфильтровать таблицу ниже по выбранному классу.</p>

           <div className="h-64 w-full cursor-pointer">
             <ResponsiveContainer width="100%" height="100%">
               <BarChart data={chartData} onClick={handleChartClick}>
                 <CartesianGrid strokeDasharray="3 3" />
                 <XAxis dataKey="name" />
                 <YAxis label={{ value: 'Средний балл', angle: -90, position: 'insideLeft' }} />
                 <Tooltip cursor={{fill: 'transparent'}} />
                 <Bar dataKey="avgScore" name="Средний балл">
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={selectedClassFilter === entry.name ? '#2563eb' : '#93c5fd'} />
                    ))}
                 </Bar>
               </BarChart>
             </ResponsiveContainer>
           </div>

           <div className="overflow-x-auto border rounded-lg max-h-[500px] overflow-y-auto">
             <table className="min-w-full divide-y divide-slate-200">
               <thead className="bg-slate-50 sticky top-0">
                 <tr>
                   <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Ученик</th>
                   <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Класс</th>
                   <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Баллы</th>
                   <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Время</th>
                   <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Дата</th>
                 </tr>
               </thead>
               <tbody className="bg-white divide-y divide-slate-200">
                 {filteredResults.map((r) => (
                   <tr key={r.id} className="hover:bg-slate-50">
                     <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">{r.studentName}</td>
                     <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{r.className}</td>
                     <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900 font-bold">{r.score}/{r.totalQuestions}</td>
                     <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{formatTime(r.timeTakenSeconds)}</td>
                     <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{new Date(r.date).toLocaleDateString()}</td>
                   </tr>
                 ))}
                 {filteredResults.length === 0 && (
                   <tr>
                     <td colSpan={5} className="px-6 py-10 text-center text-slate-500">Нет результатов для выбранных критериев</td>
                   </tr>
                 )}
               </tbody>
             </table>
           </div>

            {/* AI Analysis Section */}
            <div className="bg-indigo-50 p-6 rounded-lg border border-indigo-100">
              <h4 className="text-md font-bold text-indigo-900 mb-2">AI Аналитика по классу</h4>
              <div className="flex gap-4 mb-4">
                <select 
                  className="p-2 border border-slate-300 rounded text-sm bg-white text-slate-900"
                  onChange={(e) => runAnalysis(e.target.value)}
                  value={analyzingClass}
                >
                  <option value="">Выберите класс</option>
                  {state.classes.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <span className="text-sm text-slate-500 flex items-center">
                  {loading ? 'Анализ...' : ''}
                </span>
              </div>
              {aiAnalysis && (
                <div className="prose prose-sm text-slate-700 bg-white p-4 rounded shadow-sm border border-slate-200 whitespace-pre-wrap">
                  {aiAnalysis}
                </div>
              )}
            </div>
        </div>
      )}
    </div>
  );
};