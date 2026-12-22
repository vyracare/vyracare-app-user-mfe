import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output, signal, SimpleChanges } from '@angular/core';

import { FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import {
  VcButtonComponent,
  VcCheckboxComponent,
  VcEmailInputComponent,
  VcHeadingComponent,
  VcInputComponent,
  VcPhoneInputComponent,
  VcPostalCodeInputComponent,
  VcSelectComponent,
  VcTextComponent,
  VcTextareaComponent,
  VcToastService
} from '@vyracare/design-system';
import type { VcSelectOption } from '@vyracare/design-system';
import { PatientContraindications, PatientIntakePayload } from '../../models/patient-intake.model';
import { PatientService } from '../../services/patient.service';

type ContraindicationAnswerKey = Exclude<keyof PatientContraindications, 'details'>;

const CONTRAINDICATION_ANSWER_KEYS: readonly ContraindicationAnswerKey[] = [
  'cosmeticsOrBotanicalAllergy',
  'skinSensitivity',
  'sensitizedFacialSkinOrWounds',
  'usesAcidsOrDermatologicTreatment',
  'pacemakerOrImplantedDevice',
  'epilepsySeizuresOrCardiacIssue',
  'metalImplantsInTreatmentArea',
  'photosensitivityOrLightTriggeredEpilepsy',
  'usesPhotosensitizingMedication',
  'ocularConditionRequiringLightPrecautions',
  'activeDermatologicCondition',
  'recentFacialProcedure',
  'pregnantOrPossiblePregnancy'
];

@Component({
  selector: 'vyracare-patient-intake-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    VcButtonComponent,
    VcCheckboxComponent,
    VcEmailInputComponent,
    VcHeadingComponent,
    VcInputComponent,
    VcPhoneInputComponent,
    VcPostalCodeInputComponent,
    VcSelectComponent,
    VcTextComponent,
    VcTextareaComponent
],
  templateUrl: './patient-intake-form.component.html',
  styleUrl: './patient-intake-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PatientIntakeFormComponent implements OnChanges {
  @Input() loading = false;
  @Input() error: string | null = null;
  @Input() initialValue: PatientIntakePayload | null = null;
  @Input() readOnly = false;
  @Input() isEditMode = false;
  @Input() submitLabel = 'Salvar ficha';
  @Output() formSubmit = new EventEmitter<PatientIntakePayload>();
  readonly postalCodeLoading = signal(false);
  readonly postalCodeFeedback = signal('');
  readonly postalCodeError = signal('');
  readonly addressFieldsEnabled = signal(false);

  private readonly addressFieldNames = [
    'addressStreet',
    'addressNumber',
    'addressComplement',
    'addressNeighborhood',
    'addressCity',
    'addressState'
  ] as const;
  private resolvedPostalCode = '';

  readonly genders = ['Feminino', 'Masculino', 'Nao-binario', 'Prefiro nao informar'];
  readonly skinTypes = ['Normal', 'Seca', 'Oleosa', 'Mista', 'Sensivel'];
  readonly sunExposureLevels = ['Baixa', 'Moderada', 'Alta'];
  readonly states = [
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
    'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
    'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
  ];
  readonly genderOptions: VcSelectOption[] = this.genders.map((gender) => ({ label: gender, value: gender }));
  readonly skinTypeOptions: VcSelectOption[] = this.skinTypes.map((type) => ({ label: type, value: type }));
  readonly sunExposureOptions: VcSelectOption[] = this.sunExposureLevels.map((level) => ({
    label: level,
    value: level
  }));
  readonly stateOptions: VcSelectOption[] = this.states.map((state) => ({ label: state, value: state }));
  readonly yesNoOptions: VcSelectOption[] = [
    { label: 'Sim', value: 'sim' },
    { label: 'Não', value: 'nao' }
  ];
  readonly contraindicationSections: ReadonlyArray<{
    title: string;
    questions: ReadonlyArray<{ control: ContraindicationAnswerKey; label: string }>;
  }> = [
    {
      title: '1. Alergias e sensibilidades',
      questions: [
        { control: 'cosmeticsOrBotanicalAllergy', label: '1. Possui alergia a cosméticos, camomila ou extratos vegetais?' },
        { control: 'skinSensitivity', label: '2. Sua pele apresenta sensibilidade, irritação ou vermelhidão com facilidade?' }
      ]
    },
    {
      title: '2. Emoliente com trietanolamina',
      questions: [
        { control: 'sensitizedFacialSkinOrWounds', label: '3. Possui pele sensibilizada, feridas ou irritações no rosto?' },
        { control: 'usesAcidsOrDermatologicTreatment', label: '4. Utiliza ácidos ou realiza tratamentos dermatológicos?' }
      ]
    },
    {
      title: '3. Alta frequência',
      questions: [
        { control: 'pacemakerOrImplantedDevice', label: '5. Possui marca-passo ou dispositivo eletrônico implantado?' },
        { control: 'epilepsySeizuresOrCardiacIssue', label: '6. Possui epilepsia, convulsões ou problemas cardíacos?' },
        { control: 'metalImplantsInTreatmentArea', label: '7. Possui implantes metálicos na região tratada?' }
      ]
    },
    {
      title: '4. Máscara de LED',
      questions: [
        { control: 'photosensitivityOrLightTriggeredEpilepsy', label: '8. Possui fotossensibilidade ou epilepsia desencadeada por luz?' },
        { control: 'usesPhotosensitizingMedication', label: '9. Utiliza medicamentos que aumentam a sensibilidade à luz?' },
        { control: 'ocularConditionRequiringLightPrecautions', label: '10. Possui alguma condição ocular que exige cuidados com exposição à luz?' }
      ]
    },
    {
      title: '5. Histórico dermatológico',
      questions: [
        { control: 'activeDermatologicCondition', label: '11. Possui rosácea, dermatite, psoríase ou herpes ativa?' },
        { control: 'recentFacialProcedure', label: '12. Realizou peeling, laser ou outro procedimento facial recentemente?' },
        { control: 'pregnantOrPossiblePregnancy', label: '13. Está grávida ou existe possibilidade de gravidez?' }
      ]
    }
  ];

  readonly form: FormGroup<{
    fullName: FormControl<string>;
    birthDate: FormControl<string>;
    gender: FormControl<string>;
    cpf: FormControl<string>;
    email: FormControl<string>;
    phone: FormControl<string>;
    addressStreet: FormControl<string>;
    addressNumber: FormControl<string>;
    addressComplement: FormControl<string>;
    addressNeighborhood: FormControl<string>;
    addressCity: FormControl<string>;
    addressState: FormControl<string>;
    addressZip: FormControl<string>;
    emergencyContactName: FormControl<string>;
    emergencyContactPhone: FormControl<string>;
    mainComplaint: FormControl<string>;
    objectives: FormControl<string>;
    medicalConditions: FormControl<string>;
    allergies: FormControl<string>;
    medications: FormControl<string>;
    previousSurgeries: FormControl<string>;
    aestheticProcedures: FormControl<string>;
    skinType: FormControl<string>;
    sunExposure: FormControl<string>;
    smoking: FormControl<boolean>;
    alcohol: FormControl<boolean>;
    pregnantOrBreastfeeding: FormControl<boolean>;
    cosmeticsOrBotanicalAllergy: FormControl<string>;
    skinSensitivity: FormControl<string>;
    sensitizedFacialSkinOrWounds: FormControl<string>;
    usesAcidsOrDermatologicTreatment: FormControl<string>;
    pacemakerOrImplantedDevice: FormControl<string>;
    epilepsySeizuresOrCardiacIssue: FormControl<string>;
    metalImplantsInTreatmentArea: FormControl<string>;
    photosensitivityOrLightTriggeredEpilepsy: FormControl<string>;
    usesPhotosensitizingMedication: FormControl<string>;
    ocularConditionRequiringLightPrecautions: FormControl<string>;
    activeDermatologicCondition: FormControl<string>;
    recentFacialProcedure: FormControl<string>;
    pregnantOrPossiblePregnancy: FormControl<string>;
    contraindicationDetails: FormControl<string>;
    consent: FormControl<boolean>;
    notes: FormControl<string>;
  }>;

  constructor(
    private readonly fb: NonNullableFormBuilder,
    private readonly patientService: PatientService,
    private readonly toast: VcToastService
  ) {
    this.form = this.fb.group({
      fullName: this.fb.control('', {
        validators: [Validators.required, Validators.minLength(3)]
      }),
      birthDate: this.fb.control('', {
        validators: [Validators.required]
      }),
      gender: this.fb.control('', {
        validators: [Validators.required]
      }),
      cpf: this.fb.control('', {
        validators: [Validators.required, Validators.pattern(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/)]
      }),
      email: this.fb.control('', {
        validators: [Validators.required, Validators.email]
      }),
      phone: this.fb.control('', {
        validators: [Validators.required]
      }),
      addressStreet: this.fb.control('', {
        validators: [Validators.required]
      }),
      addressNumber: this.fb.control('', {
        validators: [Validators.required]
      }),
      addressComplement: this.fb.control(''),
      addressNeighborhood: this.fb.control('', {
        validators: [Validators.required]
      }),
      addressCity: this.fb.control('', {
        validators: [Validators.required]
      }),
      addressState: this.fb.control('', {
        validators: [Validators.required]
      }),
      addressZip: this.fb.control('', {
        validators: [Validators.required, Validators.pattern(/^\d{5}-\d{3}$/)]
      }),
      emergencyContactName: this.fb.control('', {
        validators: [Validators.required]
      }),
      emergencyContactPhone: this.fb.control('', {
        validators: [Validators.required]
      }),
      mainComplaint: this.fb.control('', {
        validators: [Validators.required]
      }),
      objectives: this.fb.control('', {
        validators: [Validators.required]
      }),
      medicalConditions: this.fb.control(''),
      allergies: this.fb.control(''),
      medications: this.fb.control(''),
      previousSurgeries: this.fb.control(''),
      aestheticProcedures: this.fb.control(''),
      skinType: this.fb.control(''),
      sunExposure: this.fb.control(''),
      smoking: this.fb.control(false),
      alcohol: this.fb.control(false),
      pregnantOrBreastfeeding: this.fb.control(false),
      cosmeticsOrBotanicalAllergy: this.fb.control('', Validators.required),
      skinSensitivity: this.fb.control('', Validators.required),
      sensitizedFacialSkinOrWounds: this.fb.control('', Validators.required),
      usesAcidsOrDermatologicTreatment: this.fb.control('', Validators.required),
      pacemakerOrImplantedDevice: this.fb.control('', Validators.required),
      epilepsySeizuresOrCardiacIssue: this.fb.control('', Validators.required),
      metalImplantsInTreatmentArea: this.fb.control('', Validators.required),
      photosensitivityOrLightTriggeredEpilepsy: this.fb.control('', Validators.required),
      usesPhotosensitizingMedication: this.fb.control('', Validators.required),
      ocularConditionRequiringLightPrecautions: this.fb.control('', Validators.required),
      activeDermatologicCondition: this.fb.control('', Validators.required),
      recentFacialProcedure: this.fb.control('', Validators.required),
      pregnantOrPossiblePregnancy: this.fb.control('', Validators.required),
      contraindicationDetails: this.fb.control(''),
      consent: this.fb.control(false, {
        validators: [Validators.requiredTrue]
      }),
      notes: this.fb.control('')
    }, { validators: [this.contraindicationDetailsValidator] });
    this.setAddressFieldsEnabled(false);
  }

  /** Reaplica os dados iniciais e as permissoes do formulario quando os inputs externos mudam. */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['initialValue'] && this.initialValue) {
      const { contraindications, ...patientFields } = this.initialValue;
      const answerValues = this.toContraindicationFormValues(contraindications);
      if (!contraindications && this.initialValue.pregnantOrBreastfeeding) {
        answerValues.pregnantOrPossiblePregnancy = 'sim';
      }
      this.form.patchValue({ ...patientFields, ...answerValues });
      this.resolvedPostalCode = this.normalizePostalCode(this.initialValue.addressZip);
      this.addressFieldsEnabled.set(this.hasInitialAddress(this.initialValue));
    }

    if (changes['initialValue'] || changes['readOnly'] || changes['isEditMode']) {
      this.applyFormAccessState();
    }
  }

  /** Valida a ficha completa e emite o payload, incluindo enderecos informados manualmente. */
  onSubmit(): void {
    if (!this.addressFieldsEnabled() || this.form.invalid) {
      this.form.markAllAsTouched();
      if (!this.addressFieldsEnabled()) {
        this.form.controls.addressZip.markAsTouched();
        this.postalCodeError.set('Consulte um CEP valido para liberar o endereco.');
      }
      return;
    }

    const values = this.form.getRawValue();
    this.formSubmit.emit({
      ...values,
      contraindications: this.toPatientContraindications(values)
    });
  }

  /** Consulta um CEP completo e libera o preenchimento manual quando o servico nao responder. */
  lookupPostalCode(postalCode: string): void {
    if (this.readOnly) return;
    const normalized = this.normalizePostalCode(postalCode);
    this.postalCodeFeedback.set('');
    this.postalCodeError.set('');
    if (normalized.length !== 8) {
      this.clearAddressFields();
      this.resolvedPostalCode = '';
      this.setAddressFieldsEnabled(false);
      this.form.controls.addressZip.markAsTouched();
      return;
    }

    if (normalized !== this.resolvedPostalCode) {
      this.clearAddressFields();
    }
    this.setAddressFieldsEnabled(false);
    this.postalCodeLoading.set(true);
    this.patientService.getAddressByPostalCode(normalized).subscribe({
      next: address => {
        this.form.patchValue({
          addressStreet: address.street,
          addressNeighborhood: address.neighborhood,
          addressCity: address.city,
          addressState: address.state,
          addressComplement: this.form.controls.addressComplement.value || address.complement || ''
        });
        this.resolvedPostalCode = normalized;
        this.setAddressFieldsEnabled(true);
        this.postalCodeLoading.set(false);
        this.postalCodeFeedback.set('Endereco localizado pelos Correios.');
      },
      error: error => {
        this.resolvedPostalCode = '';
        this.setAddressFieldsEnabled(true);
        this.postalCodeLoading.set(false);
        const message = error?.status === 404
          ? 'CEP nao encontrado. Preencha o endereco manualmente.'
          : 'Nao foi possivel consultar o CEP agora. Preencha o endereco manualmente.';
        this.postalCodeError.set(message);
        this.toast.error('Falha ao consultar CEP', message);
      }
    });
  }

  /** Restaura a ficha original em edicao ou os valores padrao de um novo cadastro. */
  resetForm(): void {
    if (this.initialValue) {
      const { contraindications, ...patientFields } = this.initialValue;
      const answerValues = this.toContraindicationFormValues(contraindications);
      if (!contraindications && this.initialValue.pregnantOrBreastfeeding) {
        answerValues.pregnantOrPossiblePregnancy = 'sim';
      }
      this.form.reset({ ...patientFields, ...answerValues });
      this.resolvedPostalCode = this.normalizePostalCode(this.initialValue.addressZip);
      this.addressFieldsEnabled.set(this.hasInitialAddress(this.initialValue));
      this.applyFormAccessState();
      return;
    }
    this.form.reset({
      fullName: '',
      birthDate: '',
      gender: '',
      cpf: '',
      email: '',
      phone: '',
      addressStreet: '',
      addressNumber: '',
      addressComplement: '',
      addressNeighborhood: '',
      addressCity: '',
      addressState: '',
      addressZip: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      mainComplaint: '',
      objectives: '',
      medicalConditions: '',
      allergies: '',
      medications: '',
      previousSurgeries: '',
      aestheticProcedures: '',
      skinType: '',
      sunExposure: '',
      smoking: false,
      alcohol: false,
      pregnantOrBreastfeeding: false,
      cosmeticsOrBotanicalAllergy: '',
      skinSensitivity: '',
      sensitizedFacialSkinOrWounds: '',
      usesAcidsOrDermatologicTreatment: '',
      pacemakerOrImplantedDevice: '',
      epilepsySeizuresOrCardiacIssue: '',
      metalImplantsInTreatmentArea: '',
      photosensitivityOrLightTriggeredEpilepsy: '',
      usesPhotosensitizingMedication: '',
      ocularConditionRequiringLightPrecautions: '',
      activeDermatologicCondition: '',
      recentFacialProcedure: '',
      pregnantOrPossiblePregnancy: '',
      contraindicationDetails: '',
      consent: false,
      notes: ''
    });
    this.resolvedPostalCode = '';
    this.addressFieldsEnabled.set(false);
    this.postalCodeFeedback.set('');
    this.postalCodeError.set('');
    this.applyFormAccessState();
  }

  /** Aplica o modo somente leitura sem perder a regra especifica dos campos de endereco. */
  private applyFormAccessState(): void {
    if (this.readOnly) {
      this.form.disable({ emitEvent: false });
      return;
    }

    this.form.enable({ emitEvent: false });
    this.setAddressFieldsEnabled(this.addressFieldsEnabled());
    this.applyImmutableEditFields();
  }

  /** Bloqueia os dados que fazem parte do registro original e nao podem ser retificados pela edicao comum. */
  private applyImmutableEditFields(): void {
    if (!this.isEditMode) return;

    for (const fieldName of ['cpf', 'skinType', 'consent', 'notes'] as const) {
      this.form.controls[fieldName].disable({ emitEvent: false });
    }
  }

  /** Sincroniza o estado habilitado dos campos dependentes da tentativa de consulta do CEP. */
  private setAddressFieldsEnabled(enabled: boolean): void {
    this.addressFieldsEnabled.set(enabled);
    for (const fieldName of this.addressFieldNames) {
      const control = this.form.controls[fieldName];
      enabled ? control.enable({ emitEvent: false }) : control.disable({ emitEvent: false });
    }
  }

  /** Remove valores de endereco associados a um CEP anterior. */
  private clearAddressFields(): void {
    this.form.patchValue({
      addressStreet: '',
      addressNumber: '',
      addressComplement: '',
      addressNeighborhood: '',
      addressCity: '',
      addressState: ''
    }, { emitEvent: false });
  }

  /** Mantem somente os oito digitos usados pelo contrato de consulta de CEP. */
  private normalizePostalCode(postalCode: string | null | undefined): string {
    return (postalCode ?? '').replace(/\D/g, '');
  }

  /** Verifica se uma ficha existente possui endereco suficiente para iniciar os campos liberados. */
  private hasInitialAddress(value: PatientIntakePayload): boolean {
    return this.normalizePostalCode(value.addressZip).length === 8
      && Boolean(value.addressStreet && value.addressNeighborhood && value.addressCity && value.addressState);
  }

  private readonly contraindicationDetailsValidator: ValidatorFn = (control) => {
    const hasPositiveAnswer = CONTRAINDICATION_ANSWER_KEYS.some(key => control.get(key)?.value === 'sim');
    const details = String(control.get('contraindicationDetails')?.value ?? '').trim();
    return hasPositiveAnswer && !details ? { contraindicationDetailsRequired: true } : null;
  };

  private toContraindicationFormValues(value?: PatientContraindications): Record<ContraindicationAnswerKey, string> & { contraindicationDetails: string } {
    return {
      cosmeticsOrBotanicalAllergy: this.toAnswerValue(value?.cosmeticsOrBotanicalAllergy),
      skinSensitivity: this.toAnswerValue(value?.skinSensitivity),
      sensitizedFacialSkinOrWounds: this.toAnswerValue(value?.sensitizedFacialSkinOrWounds),
      usesAcidsOrDermatologicTreatment: this.toAnswerValue(value?.usesAcidsOrDermatologicTreatment),
      pacemakerOrImplantedDevice: this.toAnswerValue(value?.pacemakerOrImplantedDevice),
      epilepsySeizuresOrCardiacIssue: this.toAnswerValue(value?.epilepsySeizuresOrCardiacIssue),
      metalImplantsInTreatmentArea: this.toAnswerValue(value?.metalImplantsInTreatmentArea),
      photosensitivityOrLightTriggeredEpilepsy: this.toAnswerValue(value?.photosensitivityOrLightTriggeredEpilepsy),
      usesPhotosensitizingMedication: this.toAnswerValue(value?.usesPhotosensitizingMedication),
      ocularConditionRequiringLightPrecautions: this.toAnswerValue(value?.ocularConditionRequiringLightPrecautions),
      activeDermatologicCondition: this.toAnswerValue(value?.activeDermatologicCondition),
      recentFacialProcedure: this.toAnswerValue(value?.recentFacialProcedure),
      pregnantOrPossiblePregnancy: this.toAnswerValue(value?.pregnantOrPossiblePregnancy),
      contraindicationDetails: value?.details ?? ''
    };
  }

  private toAnswerValue(value: boolean | null | undefined): string {
    return value === true ? 'sim' : value === false ? 'nao' : '';
  }

  private toPatientContraindications(values: ReturnType<typeof this.form.getRawValue>): PatientContraindications {
    return {
      cosmeticsOrBotanicalAllergy: this.toAnswerBoolean(values.cosmeticsOrBotanicalAllergy),
      skinSensitivity: this.toAnswerBoolean(values.skinSensitivity),
      sensitizedFacialSkinOrWounds: this.toAnswerBoolean(values.sensitizedFacialSkinOrWounds),
      usesAcidsOrDermatologicTreatment: this.toAnswerBoolean(values.usesAcidsOrDermatologicTreatment),
      pacemakerOrImplantedDevice: this.toAnswerBoolean(values.pacemakerOrImplantedDevice),
      epilepsySeizuresOrCardiacIssue: this.toAnswerBoolean(values.epilepsySeizuresOrCardiacIssue),
      metalImplantsInTreatmentArea: this.toAnswerBoolean(values.metalImplantsInTreatmentArea),
      photosensitivityOrLightTriggeredEpilepsy: this.toAnswerBoolean(values.photosensitivityOrLightTriggeredEpilepsy),
      usesPhotosensitizingMedication: this.toAnswerBoolean(values.usesPhotosensitizingMedication),
      ocularConditionRequiringLightPrecautions: this.toAnswerBoolean(values.ocularConditionRequiringLightPrecautions),
      activeDermatologicCondition: this.toAnswerBoolean(values.activeDermatologicCondition),
      recentFacialProcedure: this.toAnswerBoolean(values.recentFacialProcedure),
      pregnantOrPossiblePregnancy: this.toAnswerBoolean(values.pregnantOrPossiblePregnancy),
      details: values.contraindicationDetails.trim()
    };
  }

  private toAnswerBoolean(value: string): boolean | null {
    return value === 'sim' ? true : value === 'nao' ? false : null;
  }
}
