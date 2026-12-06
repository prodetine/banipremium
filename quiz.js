(() => {
  const dialog = document.querySelector('#quiz');
  if (!dialog) {
    if (location.hash === '#quiz') location.replace('quiz.html');
    return;
  }
  const saunaOnly = dialog.dataset.quizScope === 'sauna';

  // The order of the barrel models follows the public catalog.
  const models = {
    bochka: ['Баня-бочка', 200000],
    viking: ['Викинг', 395000],
    'quadro-oval': ['Квадро-овал', 550000],
    'quadro-bochka': ['Квадро-бочка', 210000],
    'quadro-deluxe': ['Квадро Делюкс', 600000],
    parus: ['Парус', 390000],
    trailer: ['Баня на прицепе', 350000]
  };
  if (!saunaOnly) {
    Object.assign(models, {
      'frame-home-1': ['Каркасный дом · проект 1'],
      'frame-home-2': ['Каркасный дом · проект 2'],
      'frame-sauna': ['Каркасная баня · проект 3'],
      'frame-home-4': ['Каркасный дом · проект 4'],
      'frame-home-5': ['Каркасный дом · проект 5']
    });
  }
  const modelId = new URLSearchParams(location.search).get('model');
  const model = Object.hasOwn(models, modelId) ? models[modelId] : null;
  const money = value => new Intl.NumberFormat('ru-RU').format(value) + '\u00a0₽';
  const selectedText = model ? model[0] + (model[1] ? ' — от ' + money(model[1]) : '') : '';
  const saunaKinds = new Map([
    ['Круглую баню-бочку', ['bochka']],
    ['Квадро-бочку или овал', ['viking', 'quadro-oval', 'quadro-bochka', 'quadro-deluxe', 'parus']],
    ['Баню на прицепе', ['trailer']],
    ['Пока выбираю — нужна помощь', Object.keys(models)]
  ]);
  const kind = saunaOnly
    ? [...saunaKinds.keys()]
    : ['Баню-бочку', 'Каркасную баню', 'Каркасный дом', 'Пока выбираю — нужна помощь'];
  const timing = ['В ближайший месяц', 'Через 2–3 месяца', 'Пока присматриваюсь'];
  const budgetBands = [
    { label: 'До 400 000 ₽', min: 0, max: 400000 },
    { label: '400 000–600 000 ₽', min: 400000, max: 600000 },
    { label: 'От 600 000 ₽', min: 600000, max: Infinity }
  ];
  const questions = [
    model
      ? { title: 'Что вас интересует в этом проекте?', options: ['Рассчитать выбранный вариант', 'Сравнить с похожими вариантами', 'Уточнить комплектацию'] }
      : { title: saunaOnly ? 'Какую баню рассматриваете?' : 'Что вы рассматриваете?', options: kind },
    {
      title: 'На сколько человек рассчитываете?',
      options: ['1–2 человека', '3–4 человека', '5 и больше']
    },
    { title: 'Когда планируете покупку?', options: timing },
    { title: 'На какой бюджет ориентируетесь?', options: budgetBands.map(band => band.label) }
  ];
  const key = 'banipremium-selection-v2:' + (model ? modelId : 'all');
  const answers = questions.map(() => null);
  let step = 0;
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (Array.isArray(draft)) {
      answers.forEach((_, index) => {
        if (questions[index].options.includes(draft[index])) answers[index] = draft[index];
      });
      const unanswered = answers.indexOf(null);
      step = unanswered < 0 ? questions.length : unanswered;
    }
  } catch { /* The selection still works when storage is unavailable. */ }

  const heading = dialog.querySelector('#quiz-heading');
  const fieldset = dialog.querySelector('.quiz-options');
  const next = dialog.querySelector('.quiz-next');
  const back = dialog.querySelector('.quiz-back');
  const questionView = dialog.querySelector('#quiz-question-view');
  const resultView = dialog.querySelector('#quiz-result-view');
  const resultHeading = dialog.querySelector('#quiz-result-heading');
  const summary = dialog.querySelector('#quiz-summary');
  const progress = dialog.querySelector('progress');
  const progressSection = dialog.querySelector('#quiz-progress-section');
  const progressPercent = dialog.querySelector('#quiz-progress-percent');
  const progressNote = dialog.querySelector('#quiz-progress-note');
  const stepLabel = dialog.querySelector('#quiz-step-label');
  const selected = dialog.querySelector('#quiz-selected');
  const edit = dialog.querySelector('.quiz-edit');
  const answersToggle = dialog.querySelector('.quiz-answers-toggle');

  if (model) {
    selected.hidden = false;
    selected.textContent = 'Вы выбрали: ' + selectedText;
    if (modelId.startsWith('frame-')) {
      document.querySelector('.quiz-return').href = 'index.html#frame-projects';
      document.querySelector('.quiz-return').textContent = 'Вернуться к проектам';
    }
  }

  const save = () => {
    try { sessionStorage.setItem(key, JSON.stringify(answers)); } catch { /* Storage is optional. */ }
  };

  function showSummary() {
    summary.replaceChildren();
    answers.forEach((value, index) => {
      const row = document.createElement('div');
      const label = document.createElement('dt');
      label.textContent = questions[index].title;
      const answer = document.createElement('dd');
      answer.textContent = value;
      row.append(label, answer);
      summary.append(row);
    });
    const price = dialog.querySelector('#quiz-result-price');
    price.hidden = Boolean(model) || (!saunaOnly && answers[0] !== 'Баню-бочку');
    if (price.hidden) return;
    const budget = budgetBands.find(band => band.label === answers[3]);
    const candidates = saunaOnly ? saunaKinds.get(answers[0]).map(id => models[id]) : Object.values(models);
    const options = candidates.filter(([, value]) => value >= budget.min && value < budget.max);
    if (options.length === 0) {
      price.textContent = 'По выбранному формату уточним варианты и стоимость по вашей заявке.';
      return;
    }
    price.textContent = 'Модели в выбранном бюджете: ' + options.map(([name, value]) => name + ' от ' + money(value)).join(', ') + '.';
  }

  function render(focus = true) {
    const done = step === questions.length;
    document.body.classList.toggle('quiz-result-active', done);
    questionView.hidden = done;
    resultView.hidden = !done;
    selected.hidden = !model || done;
    progress.value = done ? questions.length : step;
    progressPercent.textContent = (progress.value / progress.max * 100) + '%';
    progressNote.hidden = done;
    stepLabel.textContent = done ? '4 ответа из 4' : 'Вопрос ' + (step + 1) + ' из 4';
    if (done) {
      resultHeading.textContent = model ? selectedText : 'Ваш выбор';
      summary.hidden = true;
      answersToggle.setAttribute('aria-expanded', 'false');
      showSummary();
      if (focus) resultHeading.focus();
      return;
    }
    const question = questions[step];
    heading.textContent = question.title;
    fieldset.replaceChildren();
    question.options.forEach(option => {
      const label = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'quiz-answer';
      radio.value = option;
      radio.checked = answers[step] === option;
      radio.addEventListener('change', () => {
        answers[step] = option;
        next.disabled = false;
        save();
      });
      const text = document.createElement('span');
      text.textContent = option;
      label.append(radio, text);
      fieldset.append(label);
    });
    back.hidden = step === 0;
    next.disabled = answers[step] === null;
    next.textContent = step === questions.length - 1 ? 'Посмотреть результат' : 'Далее';
    if (focus) heading.focus();
  }

  next.addEventListener('click', () => {
    if (answers[step] === null) return;
    step++;
    render();
  });
  back.addEventListener('click', () => { step--; render(); });
  answersToggle.addEventListener('click', () => {
    const expanded = summary.hidden;
    summary.hidden = !expanded;
    answersToggle.setAttribute('aria-expanded', String(expanded));
  });
  edit.addEventListener('click', () => { step = 0; render(); });
  window.saunaQuiz = {
    // Both lead routes preserve four answer rows; include the selection and price in the first.
    getLeadDetails: () => ({ quiz: answers.map((answer, index) => ({
      question: index === 0 && model ? 'Выбранная модель и запрос' : questions[index].title,
      answer: index === 0 && model ? selectedText + '. ' + answer : answer
    })) }),
    setSubmitting: active => { edit.disabled = active; },
    markSubmitted: () => {
      try { sessionStorage.removeItem(key); } catch { /* Storage is optional. */ }
      resultView.hidden = true;
      document.body.classList.remove('quiz-result-active');
      progressSection.hidden = true;
      dialog.querySelector('#quiz-confirmation').hidden = false;
      dialog.querySelector('#quiz-confirmation-heading').focus();
    }
  };
  render(false);
})();
