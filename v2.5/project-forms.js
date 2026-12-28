(() => {
  const privacyUrl='privacy.html';
  const field=(name,type,label,required=false)=>`<div class="t-input-group" data-input-lid="${name}" data-field-type="${type==='email'?'em':type==='tel'?'ph':'nm'}" data-field-name="${name}"><div class="t-input-block"><label><span class="form-field-label">${label}</span><input class="t-input" name="${name}" type="${type}" placeholder="${label}" autocomplete="${type==='tel'?'tel':type==='email'?'email':'name'}" ${required?'required':''} ${type==='email'?'maxlength="254" autocapitalize="none" spellcheck="false"':''} ${type==='tel'?'inputmode="tel" value="+7" pattern="[+]7[0-9]{10}"':''}></label><div class="t-input-error"></div></div></div>`;
  const outboundArrow = '<svg class="action-icon" aria-hidden="true" focusable="false"><use href="#action-up-right"/></svg>';
  function form(id,hasEmail){return `<div class="r t-rec t396 gooddo-form-record" id="rec${id}" data-record-type="396"><form id="form${id}" name="form${id}" class="gooddo-project-form t-form js-form-proccess" method="POST" action="api/leads"><input type="text" hidden autocomplete="off" name="website"><input type="hidden" name="Project" value=""><div class="js-successbox t-form__successbox" role="status" style="display:none">Спасибо за обращение — наш менеджер свяжется с вами в ближайшее время</div><div class="t-form__inputsbox"><div class="gooddo-form-fields">${field('name','text','Имя',true)}${hasEmail?field('email','email','Почта'):''}${field('Phone','tel','Телефон',true)}<div class="t-form__submit"><button type="submit" class="t-submit">${hasEmail?'Оставить заявку':'Перезвоните мне'} ${outboundArrow}</button></div></div><div class="t-input-group consent-group" data-input-lid="consent" data-field-type="cb"><div class="t-input-block"><label class="form-consent"><input type="checkbox" name="consent" value="yes" class="t-checkbox" required><span>Согласен на обработку персональных данных и ознакомился с <a href="${privacyUrl}" target="_blank" rel="noopener">политикой конфиденциальности</a></span></label><div class="t-input-error"></div></div></div><p class="form-local-status" role="status" aria-live="polite"></p></div></form></div>`}
  const final=document.querySelector('.final-content');
  if (final) {
    final.classList.add('final-project');
    final.innerHTML = `
      <h2>Будем рады сделать<br> с вами классные проекты</h2>
      ${form('1234959346',true)}
      <div class="final-project-bottom">
        <div class="work-geography">
          <h3>Где мы работаем</h3>
          <ol>
            <li>Базируемся в Москве</li>
            <li>Выезжаем в другие города</li>
            <li>Формируем локальные съёмочные команды под проект</li>
          </ol>
        </div>
        <address class="project-contacts">
          <a href="mailto:gooddoprod@gmail.com"><span>Почта</span>gooddoprod@gmail.com</a>
          <a href="tel:+79254082554"><span>Телефон</span>+7 (925) 408-25-54</a>
          <a href="https://t.me/ramil_arifullov" target="_blank" rel="noopener"><span>Telegram</span><span>ramil_arifullov ${outboundArrow}</span></a>
        </address>
      </div>`;
  }
  const modal=document.createElement('dialog');modal.id='estimate-dialog';modal.className='estimate-dialog';modal.setAttribute('aria-labelledby','estimate-heading');modal.innerHTML=`<button type="button" class="estimate-close" aria-label="Закрыть форму">×</button><span class="eyebrow">GOODDO / РАССЧИТАТЬ ПРОЕКТ</span><h2 id="estimate-heading">Позвоним вам, уточним детали и рассчитаем стоимость проекта</h2>${form('1579755771',false)}`;document.body.appendChild(modal);
  let lastTrigger=null;
  window.openGooddoEstimate = (project = '', trigger) => {
    if (typeof stopFlight === 'function') stopFlight();
    lastTrigger = trigger || document.activeElement;
    const estimateForm = modal.querySelector('.gooddo-project-form');
    const inputs = estimateForm.querySelector('.t-form__inputsbox');
    if (inputs.hidden) {
      const success = estimateForm.querySelector('.js-successbox');
      estimateForm.reset();
      estimateForm.classList.remove('js-send-form-success');
      success.style.display = 'none';
      inputs.hidden = false;
    }
    if (estimateForm.getAttribute('aria-busy') === 'true') {
      modal.showModal();
      return;
    }
    modal.querySelector('[name="Project"]').value = project;
    setFormStatus(estimateForm, '');
    document.querySelectorAll('#showreel-video, #project-video').forEach(video => video.pause());
    modal.showModal();
    modal.querySelector('[name="name"]').focus({ preventScroll: true });
  };
  modal.querySelector('.estimate-close').addEventListener('click',()=>modal.close());modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});modal.addEventListener('close',()=>lastTrigger?.focus({preventScroll:true}));
  document.addEventListener('click',e=>{const trigger=e.target.closest('#project-source,.route-contact,[data-estimate]');if(!trigger)return;e.preventDefault();window.openGooddoEstimate(trigger.id==='project-source'?(trigger.dataset.project||document.getElementById('project-title')?.textContent||''):'',trigger)});
  function setFormStatus(form, message, kind = '') {
    const status = form.querySelector('.form-local-status');
    status.textContent = message;
    status.dataset.state = kind;
  }

  function invalidMessage(field) {
    if (field.name === 'name' && field.validity.valueMissing) return 'Укажите ваше имя';
    if (field.name === 'Phone') return 'Введите 10 цифр после +7';
    if (field.name === 'email') return 'Введите адрес латиницей, например name@example.ru';
    if (field.name === 'consent') return 'Подтвердите согласие на обработку персональных данных';
    return field.validationMessage;
  }

  const emailChars = /^[a-zA-Z0-9.!#$%&'*+\/=?^_`{|}~@-]*$/;
  const emailAddress = /^[a-zA-Z0-9!#$%&'*+\/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+\/=?^_`{|}~-]+)*@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

  function checkEmail(input) {
    const address = input.value;
    const valid = input.validity.typeMismatch === false && emailAddress.test(address)
      && address.indexOf('@') <= 64 && address.length <= 254;
    input.setCustomValidity(!address || valid ? '' : invalidMessage(input));
  }

  function configureEmail(input, hint) {
    hint.setAttribute('aria-live', 'polite');
    function explain() {
      hint.textContent = invalidMessage(input);
    }
    const permitted = text => emailChars.test(text);
    input.addEventListener('beforeinput', event => {
      if (event.data && !permitted(event.data)) {
        event.preventDefault();
        explain();
      }
    });
    input.addEventListener('paste', event => {
      const text = event.clipboardData?.getData('text');
      if (text && !permitted(text.trim())) {
        event.preventDefault();
        explain();
      }
    });
    let previous = '';
    input.addEventListener('input', () => {
      if (permitted(input.value)) previous = input.value;
      else {
        input.value = previous;
        explain();
      }
      checkEmail(input);
    });
  }

  function configurePhone(input) {
    let pendingCountryCode = false;
    const normalize = () => {
      const raw = input.value;
      const caret = input.selectionStart ?? raw.length;
      const prefixed = raw.startsWith('+7');
      const offset = prefixed ? 2 : 0;
      let digits = raw.slice(offset).replace(/\D/g, '');
      let cursor = raw.slice(offset, caret).replace(/\D/g, '').length;
      if ((!prefixed || pendingCountryCode) && /^[78]\d{10,}$/.test(digits)) {
        digits = digits.slice(1);
        cursor--;
        pendingCountryCode = false;
      }
      input.value = '+7' + digits.slice(0, 10);
      input.setSelectionRange(2 + Math.max(0, cursor), 2 + Math.max(0, cursor));
    };
    input.addEventListener('beforeinput', event => {
      const start = input.selectionStart;
      const end = input.selectionEnd;
      if (event.inputType.startsWith('delete') && end <= 2 && event.inputType !== 'deleteContentForward') {
        event.preventDefault();
        input.setSelectionRange(2, 2);
        return;
      }
      if (start <= 2 && end === input.value.length) {
        pendingCountryCode = true;
      } else if (start !== end || start < input.value.length) {
        pendingCountryCode = false;
      }
      if (start < 2) input.setSelectionRange(2, Math.max(2, end));
    });
    input.addEventListener('input', normalize);
    input.form.addEventListener('reset', () => { pendingCountryCode = false; });
    return normalize;
  }

  document.querySelectorAll('.gooddo-project-form').forEach(form => {
    const phone = form.querySelector('[name="Phone"]');
    const normalizePhone = configurePhone(phone);
    const email = form.querySelector('[type="email"]');
    const consent = form.querySelector('.consent-group');
    const submit = form.querySelector('.t-form__submit');
    consent.after(submit);
    if (email) {
      submit.insertAdjacentHTML('beforeend', '<a class="contact-telegram" href="https://t.me/ramil_arifullov" target="_blank" rel="noopener">Telegram</a>');
    }
    form.elements.namedItem('name').maxLength = 100;

    const fields = [...form.querySelectorAll('.t-input, .t-checkbox')];
    const fieldErrors = new Map();
    fields.forEach(field => {
      if (field.classList.contains('t-input')) field.removeAttribute('placeholder');
      const error = field.closest('.t-input-group').querySelector('.t-input-error');
      error.id = `${form.id}-${field.name}-error`;
      const localError = document.createElement('span');
      localError.className = 'form-field-error';
      localError.id = `${error.id}-local`;
      error.before(localError);
      fieldErrors.set(field, localError);
      field.setAttribute('aria-describedby', `${localError.id} ${error.id}`);
    });

    if (email) configureEmail(email, fieldErrors.get(email));

    form.addEventListener('invalid', event => {
      const field = event.target;
      const message = invalidMessage(field);
      field.setAttribute('aria-invalid', 'true');
      fieldErrors.get(field).textContent = message;
      if (field === form.querySelector('input:invalid')) {
        setFormStatus(form, message, 'error');
      }
    }, true);

    form.addEventListener('input', event => {
      const field = event.target;
      if (!fieldErrors.has(field)) return;
      if (field === phone) phone.setCustomValidity('');
      field.removeAttribute('aria-invalid');
      fieldErrors.get(field).textContent = '';
      setFormStatus(form, '');
    }, true);

    const button = submit.querySelector('button');
    const receiver = document.querySelector('meta[name="gooddo-leads"]');
    if (!receiver) {
      consent.insertAdjacentHTML('afterend', '<p class="draft-notice">Заявку нужно отправить из вашей почты или через Telegram</p>');
    }
    const name = form.elements.namedItem('name');
    name.addEventListener('input', () => name.setCustomValidity(''));
    function prepareDraft(body) {
      const status = form.querySelector('.form-local-status');
      setFormStatus(form, 'Черновик готов. Отправьте письмо или скопируйте текст для Telegram');
      const links = document.createElement('span');
      links.className = 'draft-actions';
      const mail = document.createElement('a');
      mail.textContent = 'Открыть письмо';
      mail.href = 'mailto:gooddoprod@gmail.com?subject=' + encodeURIComponent('Обсудить проект') + '&body=' + encodeURIComponent(body);
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.textContent = 'Скопировать';
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(body);
          copy.textContent = 'Скопировано';
        } catch {
          const text = document.createElement('textarea');
          text.readOnly = true;
          text.value = body;
          text.setAttribute('aria-label', 'Текст заявки');
          copy.replaceWith(text);
          text.select();
        }
      };
      links.append(mail, copy);
      if (!email) links.insertAdjacentHTML('beforeend','<a href="https://t.me/ramil_arifullov" target="_blank" rel="noopener">Telegram</a>');
      status.append(links);
      mail.focus({preventScroll:true});
      status.scrollIntoView({block:'nearest'});
    }
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (button.disabled) return;
      normalizePhone();
      name.setCustomValidity(name.value.trim() ? '' : 'Укажите ваше имя');
      if (email) checkEmail(email);
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const body = ['Здравствуйте! Хочу обсудить проект с GoodDo', '',
        data.get('Project') && 'Проект — ' + data.get('Project'),
        'Имя — ' + data.get('name'),
        email && 'Почта — ' + email.value,
        'Телефон — ' + phone.value].filter(Boolean).join('\n');
      if (!receiver) return prepareDraft(body);
      form.setAttribute('aria-busy', 'true');
      button.disabled = true;
      fields.forEach(field => field.disabled = true);
      setFormStatus(form, 'Отправляем заявку…');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(receiver.content, {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify(Object.fromEntries(data)), signal: controller.signal,
          mode: 'same-origin', redirect: 'error'
        });
        if (response.status === 429) {
          setFormStatus(form, 'Слишком много попыток. Повторите позже', 'error');
          return;
        }
        if (!response.ok || (await response.json()).ok !== true) throw Error('No receipt');
        setFormStatus(form, '');
        form.querySelector('.t-form__inputsbox').hidden = true;
        const success = form.querySelector('.js-successbox');
        success.textContent = 'Заявка отправлена. Свяжемся с вами в ближайшее время';
        success.style.display = 'block';
        success.tabIndex = -1;
        if (!form.closest('dialog:not([open])')) success.focus({preventScroll:true});
      } catch {
        setFormStatus(form, 'Не удалось подтвердить отправку. Повторите позже или позвоните +7 (925) 408-25-54', 'error');
      } finally {
        clearTimeout(timeout);
        fields.forEach(field => field.disabled = false);
        button.disabled = false;
        form.removeAttribute('aria-busy');
      }
    });
  });
  document.documentElement.dataset.formsReady = 'true';
})();