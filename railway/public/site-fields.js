// Stable keys serve as the public text contract. Only text and placeholders are editable.
(function (root) {
  const groups = [];
  function section(id, name, target, entries) {
    const fields = [];
    groups.push({ id, name, target, fields });
    for (const [key,label,selector,max=100,index=0] of entries) {
      fields.push({key:id+'.'+key,label,selector,max,index});
    }
  }
  const times = (number, fn) => Array.from({length:number},(_,i)=>fn(i+1,i)).flat();
  function heading(base) {
    return [['brow','Над заголовком',base+' .eyebrow',75],
      ['title','Заголовок',base+' h2',90],['accent','Выделенная часть',base+' h2 em',90],
      ['intro','Вступление',base+'>p:last-child',650]];
  }
  section('hero','Главный экран','.hero',[
    ['by','Мастер и город','.hero .eyebrow',58],['title','Заголовок','#heroTitle',38],
    ['accent','Вторая строка','#heroTitle span',42],['lead','Подзаголовок','.hero .lead',150],
    ['body','Описание','.hero .description',450],['button','Кнопка каталога','.hero [data-catalog]',30],
    ['shop','Кнопка магазина','.hero .shop-telegram span',32],['idea','Вопрос','.hero-idea',48],
    ['talk','Приглашение','.hero-idea span',38],['quote','Цитата','.signature p',120],
    ['sign','Подпись','.signature small',50],
    ...times(3,(n,i)=>[['tag'+n,'Работа '+n+' · подпись','.piece .label small',36,i],['name'+n,'Работа '+n+' · название','.piece .label strong',42,i],['short'+n,'Работа '+n+' · кратко','.piece .mobile-name',22,i]])
  ]);
  section('benefit','Преимущества и лента','.benefits',[
    ...times(4,(n,i)=>[['line'+n,'Преимущество '+n,'.benefit>span',90,i]]),
    ...times(5,(n,i)=>[['ticker'+n,'Бегущая строка · '+n,'.ribbon-track>div:first-child>span',44,i]])
  ]);
  section('forest','Лесные истории','#featured',[
    ...heading('.edition-heading'),['wood','О материале','.wood-character>p'],
    ['material','Название материала','.wood-character>p em',45],
    ...times(3,(n,i)=>[['point'+n,'Свойство '+n,'.wood-character>span>b',36,i],['detail'+n,'Описание '+n,'.wood-character>span',125,i]]),
    ['note','Уточнение','.wood-character small',140],['quote','Цитата','.edition-quote',105],['last','Завершение цитаты','.edition-quote em',80],
    ...times(2,(n,i)=>[['tag'+n,'Работа '+n+' · подпись','.edition-caption small',54,i],['work'+n,'Работа '+n+' · название','.edition-caption h3',56,i],['link'+n,'Работа '+n+' · кнопка','.edition-caption button',34,i]])
  ]);
  section('directions','Разделы каталога','#directions',[
    ...heading('#directions .section-heading'),
    ...times(3,(n,i)=>[['tag'+n,'Раздел '+n+' · подпись','.category small',50,i],['name'+n,'Раздел '+n+' · название','.category strong',60,i],['button'+n,'Раздел '+n+' · кнопка','.category-action',32,i]])
  ]);
  section('catalog','Каталог работ','#catalog',[
    ...heading('#catalog .section-heading'),['note','Подпись над товарами','.catalog-meta span:last-child',110],
    ['query','Подсказка в поиске','#search@',60],['more','Кнопка под товарами','#showMore',50],
    ['empty','Пустой поиск · заголовок','#noResults h3'],['tip','Пустой поиск · подсказка','#noResults p',230],
    ['price','Подпись к цене в карточке','.product-info .price-note',320]
  ]);
  section('compare','До и после обработки','#before-after',[
    ...heading('.comparison-intro').slice(0,3),['intro','Как сравнить','.comparison-intro>p:not(.eyebrow)',430],
    ['hint','Подсказка под фото','#comparisonHint',48],
    ...times(2,(n,i)=>[['label'+n,'Этап '+n,'.comparison-note-label',48,i],['name'+n,'Заголовок '+n,'.comparison-notes h3',84,i]]),
    ...['rabbit','coaster'].flatMap((key,i)=>['name','before','after'].map((part,k)=>[key+'_'+part,(i?'Подставка':'Заяц')+' · '+['название','до','после'][k],'pair:'+key+':'+part,k?470:74])),
    ['sign','Подпись','.comparison-sign',125]
  ]);
  section('videos','Видео из мастерской','#workshop',heading('.films-heading'));
  section('master','О мастере','#master',[
    ['name','Имя под портретом','.portrait figcaption',60],['city','Город','.portrait figcaption span',100],
    ...heading('.story-copy').slice(0,3),...times(3,(n,i)=>[['body'+n,'Абзац '+n,'.story-copy>p:not(.eyebrow)',1400,i]]),
    ['link','Кнопка связи','.story-copy .text-link',42],['signature','Подпись','.signature-line',52],['line','Подпись мастерской','.signature-line small',64]
  ]);
  section('process','Как создаются изделия','#material',[
    ...heading('.material-intro').slice(0,3),
    ...times(3,(n,i)=>[['tag'+n,'Фото '+n+' · подпись','.material-triptych figcaption>span',45,i],['name'+n,'Фото '+n+' · название','.material-triptych figcaption',80,i],['text'+n,'Фото '+n+' · описание','.material-triptych figcaption p',310,i]]),
    ['section','Заголовок этапов','.making-intro h3'],['em','Выделенная часть','.making-intro h3 em'],['note','Вступление','.making-intro p',620],
    ...times(5,(n,i)=>[['step'+n,'Шаг '+n+' · заголовок','.making-steps h4',64,i],['body'+n,'Шаг '+n+' · описание','.making-steps p',305,i]]),
    ['fine','Примечание','.material-note',370]
  ]);
  section('bath','Для бани','#bath',[
    ...heading('.bath-copy').slice(0,3),['lead','Подзаголовок','.bath-copy .intro',250],
    ['text','Описание','.bath-copy>p:not([class])',470],['button','Кнопка раздела','.bath-copy .primary',46],
    ['help','Подсказка · заголовок','.bath-help b',84],['hint','Подсказка · текст','.bath-help p',390],
    ['ask','Кнопка обсуждения','.bath-help a',50],['fine','Условия использования','.bath-copy .fine',350],
    ...times(2,(n,i)=>[['work'+n,'Фото '+n+' · название','#bath figcaption b',80,i],['note'+n,'Фото '+n+' · подпись','#bath figcaption small',125,i]])
  ]);
  section('custom','Своя идея','#custom',[
    ...heading('.custom-heading'),['caption','Подпись к фото','.atelier-caption span',95],
    ['hint','Подсказка к форме','#ideaForm .eyebrow',75],['form','Заголовок формы','#ideaForm h3',75],
    ['prompt','Подпись поля','#ideaForm>label',70],['idea','Пример идеи','#ideaText@',175],
    ['more','Дополнительные поля','.idea-details summary',65],['size','Подсказка к размеру','#ideaSize@',82],
    ['name','Подсказка к имени','#customerName@',68],['send','Кнопка формы','#ideaForm [type=submit]',49],['note','Подпись под формой','#ideaForm .fine',300]
  ]);
  section('order','Как заказать','#order',[
    ...heading('.order-story').slice(0,3),['body','Вступление','.order-story>p:not([class])',420],
    ...times(3,(n,i)=>[['step'+n,'Шаг '+n+' · заголовок','.order-steps h3',85,i],['text'+n,'Шаг '+n+' · описание','.order-steps p',360,i]]),
    ['sign','Цитата','.order-sign',140],['author','Подпись','.order-sign small',54],
    ['caption','Подборка · над заголовком','.selection-title p',48],['name','Подборка · заголовок','.selection-title h3',72],['em','Выделенная часть','.selection-title em',60],
    ['button','Кнопка подборки','.preview-bottom button',55]
  ]);
  section('faq','Вопросы и ответы','#questions',[
    ...heading('.faq-heading'),['contact','Ссылка для связи','.faq-heading p a',52],
    ...times(4,(n,i)=>[['q'+n,'Вопрос '+n,'.faq-list summary',170,i],['a'+n,'Ответ '+n,'.faq-list p',1200,i]]),
    ['idea','Ссылка в первом ответе','.faq-list a',55]
  ]);
  section('contacts','Контакты','#contacts',[
    ...heading('.contact-grid>div:first-child'),['basket','Ссылка на подборку','.contact-bag',55],
    ['tail','После ссылки','.contact-grid>div:first-child>p:last-child#tail',300],
    ['name','Имя мастера','.contact-card .eyebrow',65],['call','Кнопка звонка','.contact-actions a',35],
    ['copy','Кнопка копирования','.contact-actions button',37],['telegram','Кнопка Telegram','.contact-telegram span',52],['hint','Подпись под кнопкой','.contact-telegram small',78],
    ['city','Город и доставка','.contact-card .fine',240]
  ]);
  section('footer','Подвал сайта','#site-footer',[
    ['subtitle','Подпись под логотипом','.footer-lockup .brand-small',66],['quote','Девиз','.vf-motto',110],
    ['note','Описание','.vf-note',250],...times(3,(n,i)=>[['column'+n,'Колонка '+n,'.vf-top h2',40,i]]),
    ...times(8,(n,i)=>[['link'+n,'Ссылка '+n,'.vf-nav a',52,i]]),
    ['city','Город','.vf-place>span'],['delivery','Доставка','.vf-place small']
  ]);
  section('nav','Верхнее меню','.header',[
    ['caption','Подпись под логотипом','.header .brand-small',46],
    ...times(7,(n,i)=>[['link'+n,'Пункт '+n+' · компьютер','.header .nav a',22,i],['mobile'+n,'Пункт '+n+' · телефон','#mobileNav a',38,i]])
  ]);
  section('selection','Подборка и отправка','#bagDialog',[
    ['brow','Над заголовком','.bag-head .eyebrow',48],['title','Заголовок','#bagTitle',48],['guide','Подсказка','.bag-guide',320],
    ['empty','Пустая подборка · заголовок','.bag-empty h3',90],['how','Пустая подборка · текст','.bag-empty p',180],
    ['idea','Подсказка для идеи','#bagIdea@',160],['wish','Подсказка к пожеланиям','#bagComment@',180],
    ['review','Обсуждение · над заголовком','#bagForm .eyebrow',50],['question','Заголовок пожеланий','#bagForm h3',80],
    ['fine','Условия заказа','#bagForm .fine',300],['send','Отправка · заголовок','#sendTitle',52],['em','Выделенная часть','#sendTitle em',52],
    ['intro','Отправка · вступление','.send-content>p:not([class])',450],['note','Подсказка перед отправкой','.send-content .fine',300]
  ]);
  if (typeof module !== 'undefined' && module.exports) module.exports = groups;
  else root.WorkshopFields = groups;
})(globalThis);
