import { h } from '../utils/dom.js';
import { addCare, getState } from '../store.js';
import { CATEGORIES, STAFF, WARDS } from '../data/mock.js';
import { Button } from '../components/button.js';
import { Field } from '../components/fields.js';
import { Segmented } from '../components/segmented.js';
import { closeModal, openModal } from './modal.js';

export function openNewCareModal() {
  let priority = 'normal';

  openModal({
    size: 'md',
    render: () => {
      const onSubmit = (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const bed = String(data.get('bed')).trim().toLowerCase();
        const patient = getState().patients.find((p) => p.bed.toLowerCase() === bed);

        if (!patient) {
          form.elements.bed.setCustomValidity('Leito não encontrado');
          form.elements.bed.reportValidity();
          return;
        }

        addCare({
          patientId: patient.id,
          title: String(data.get('title')).trim(),
          time: data.get('time'),
          category: data.get('category'),
          procedure: String(data.get('procedure')).trim(),
          responsible: data.get('responsible'),
          priority,
        });
        closeModal();
      };

      const form = h(
        'form',
        { class: 'form', onSubmit },
        Field({ label: 'Ala', name: 'ward', options: WARDS, value: WARDS[0] }),
        h(
          'div',
          { class: 'form-row' },
          Field({
            label: 'Leito',
            name: 'bed',
            placeholder: '12A',
            autocomplete: 'off',
            onInput: (event) => event.target.setCustomValidity(''),
          }),
          Field({ label: 'Horário limite', name: 'time', type: 'time' }),
        ),
        Field({ label: 'Título', name: 'title', placeholder: 'Ex.: Dipirona', hint: 'Aparece na etiqueta da grade' }),
        Field({ label: 'Categoria', name: 'category', options: CATEGORIES, placeholder: 'Escolha a categoria' }),
        Field({ label: 'Procedimento', name: 'procedure', placeholder: 'Ex.: Dipirona 1 g IV, diluir em 100 ml' }),
        h(
          'div',
          { class: 'form-row form-row--staff' },
          Field({
            label: 'Responsável',
            name: 'responsible',
            options: STAFF,
            value: STAFF[0],
            hint: 'Profissional ou turno que executa',
          }),
          h(
            'div',
            { class: 'priority' },
            h('span', { class: 'priority__label' }, 'Prioridade'),
            Segmented({
              label: 'Prioridade',
              value: priority,
              items: [
                { value: 'normal', label: 'Normal' },
                { value: 'high', label: 'Alta' },
              ],
              onChange: (value) => {
                priority = value;
              },
            }),
          ),
        ),
        Button({ label: '✓ Registrar cuidado', type: 'submit', block: true }),
      );

      return { title: 'Novo cuidado', content: [form] };
    },
  });
}
