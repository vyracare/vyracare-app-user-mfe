import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Input, OnChanges, Output, signal, SimpleChanges } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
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
    { label: 'Sim', value: 'yes' },
    { label: 'Nao', value: 'no' }
  ];
  readonly contraindicationGroups = [
    {
      title: '1. Alergias e sensibilidades',
      questions: [
        { field: 'cosmeticsOrBotanicalAllergy', label: 'Possui alergia a cosmeticos, camomila ou extratos vegetais?' },
        { field: 'sensitiveSkin', label: 'Sua pele apresenta sensibilidade, irritacao ou vermelhidao com facilidade?' }
      ]
    },
    {
      title: '2. Emoliente com trietanolamina',
      questions: [
        { field: 'facialSkinSensitizedOrWounded', label: 'Possui pele sensibilizada, feridas ou irritacoes no rosto?' },
        { field: 'usesAcidsOrDermatologicalTreatments', label: 'Utiliza acidos ou realiza tratamentos dermatologicos?' }
      ]
    },
    {
      title: '3. Alta frequencia',
      questions: [
        { field: 'hasPacemakerOrImplantedDevice', label: 'Possui marca-passo ou dispositivo eletronico implantado?' },
        { field: 'hasEpilepsyConvulsionsOrHeartProblems', label: 'Possui epilepsia, convulsoes ou problemas cardiacos?' },
        { field: 'hasMetalImplantsInTreatmentArea', label: 'Possui implantes metalicos na regiao tratada?' }
      ]
    },
    {
      title: '4. Mascara de LED',
      questions: [
        { field: 'hasPhotosensitivityOrLightTriggeredEpilepsy', label: 'Possui fotossensibilidade ou epilepsia desencadeada por luz?' },
        { field: 'usesPhotosensitizingMedication', label: 'Utiliza medicamentos que aumentam a sensibilidade a luz?' },
        { field: 'hasEyeConditionRequiringLightCare', label: 'Possui alguma condicao ocular que exige cuidados com exposicao a luz?' }
      ]
    },
    {
      title: '5. Historico dermatologico',
      questions: [
        { field: 'hasRosaceaDermatitisPsoriasisOrActiveHerpes', label: 'Possui rosacea, dermatite, psoriase ou herpes ativa?' },
        { field: 'hadRecentPeelingLaserOrFacialProcedure', label: 'Realizou peeling, laser ou outro procedimento facial recentemente?' },
        { field: 'isPregnantOrPossiblyPregnant', label: 'Esta gravida ou existe possibilidade de gravidez?' }
      ]
    }
  ] as const;
  private readonly contraindicationAnswerFields = [
    'cosmeticsOrBotanicalAllergy',
    'sensitiveSkin',
    'facialSkinSensitizedOrWounded',
    'usesAcidsOrDermatologicalTreatments',
    'hasPacemakerOrImplantedDevice',
    'hasEpilepsyConvulsionsOrHeartProblems',
    'hasMetalImplantsInTreatmentArea',
    'hasPhotosensitivityOrLightTriggeredEpilepsy',
    'usesPhotosensitizingMedication',
    'hasEyeConditionRequiringLightCare',
    'hasRosaceaDermatitisPsoriasisOrActiveHerpes',
    'hadRecentPeelingLaserOrFacialProcedure',
    'isPregnantOrPossiblyPregnant'
  ] as const;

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
    contraindications: FormGroup<{
      cosmeticsOrBotanicalAllergy: FormControl<string>;
      sensitiveSkin: FormControl<string>;
      facialSkinSensitizedOrWounded: FormControl<string>;
      usesAcidsOrDermatologicalTreatments: FormControl<string>;
      hasPacemakerOrImplantedDevice: FormControl<string>;
      hasEpilepsyConvulsionsOrHeartProblems: FormControl<string>;
      hasMetalImplantsInTreatmentArea: FormControl<string>;
      hasPhotosensitivityOrLightTriggeredEpilepsy: FormControl<string>;
      usesPhotosensitizingMedication: FormControl<string>;
      hasEyeConditionRequiringLightCare: FormControl<string>;
      hasRosaceaDermatitisPsoriasisOrActiveHerpes: FormControl<string>;
      hadRecentPeelingLaserOrFacialProcedure: FormControl<string>;
      isPregnantOrPossiblyPregnant: FormControl<string>;
      details: FormControl<string>;
    }>;
    skinType: FormControl<string>;
    sunExposure: FormControl<string>;
    smoking: FormControl<boolean>;
    alcohol: FormControl<boolean>;
    pregnantOrBreastfeeding: FormControl<boolean>;
    consent: FormControl<boolean>;
    notes: FormControl<string>;
  }>;

  constructor(
    private readonly fb: NonNullableFormBuilder,
    private readonly patientService: PatientService,
    private readonly toast: VcToastService,
    private readonly destroyRef: DestroyRef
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
      contraindications: this.fb.group({
        cosmeticsOrBotanicalAllergy: this.fb.control('', { validators: [Validators.required] }),
        sensitiveSkin: this.fb.control('', { validators: [Validators.required] }),
        facialSkinSensitizedOrWounded: this.fb.control('', { validators: [Validators.required] }),
        usesAcidsOrDermatologicalTreatments: this.fb.control('', { validators: [Validators.required] }),
        hasPacemakerOrImplantedDevice: this.fb.control('', { validators: [Validators.required] }),
        hasEpilepsyConvulsionsOrHeartProblems: this.fb.control('', { validators: [Validators.required] }),
        hasMetalImplantsInTreatmentArea: this.fb.control('', { validators: [Validators.required] }),
        hasPhotosensitivityOrLightTriggeredEpilepsy: this.fb.control('', { validators: [Validators.required] }),
        usesPhotosensitizingMedication: this.fb.control('', { validators: [Validators.required] }),
        hasEyeConditionRequiringLightCare: this.fb.control('', { validators: [Validators.required] }),
        hasRosaceaDermatitisPsoriasisOrActiveHerpes: this.fb.control('', { validators: [Validators.required] }),
        hadRecentPeelingLaserOrFacialProcedure: this.fb.control('', { validators: [Validators.required] }),
        isPregnantOrPossiblyPregnant: this.fb.control('', { validators: [Validators.required] }),
        details: this.fb.control('', { validators: [Validators.maxLength(2000)] })
      }),
      skinType: this.fb.control(''),
      sunExposure: this.fb.control(''),
      smoking: this.fb.control(false),
      alcohol: this.fb.control(false),
      pregnantOrBreastfeeding: this.fb.control(false),
      consent: this.fb.control(false, {
        validators: [Validators.requiredTrue]
      }),
      notes: this.fb.control('')
    });
    this.form.controls.contraindications.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.updateContraindicationDetailsValidation());
    this.setAddressFieldsEnabled(false);
  }

  /** Reaplica os dados iniciais e as permissoes do formulario quando os inputs externos mudam. */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['initialValue'] && this.initialValue) {
      this.form.patchValue({
        ...this.initialValue,
        contraindications: this.toFormContraindications(this.initialValue.contraindications)
      });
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

    const value = this.form.getRawValue();
    this.formSubmit.emit({
      ...value,
      contraindications: this.toPayloadContraindications(value.contraindications)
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
      this.form.reset({
        ...this.initialValue,
        contraindications: this.toFormContraindications(this.initialValue.contraindications)
      });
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
      contraindications: this.emptyContraindicationsForm(),
      skinType: '',
      sunExposure: '',
      smoking: false,
      alcohol: false,
      pregnantOrBreastfeeding: false,
      consent: false,
      notes: ''
    });
    this.resolvedPostalCode = '';
    this.addressFieldsEnabled.set(false);
    this.postalCodeFeedback.set('');
    this.postalCodeError.set('');
    this.applyFormAccessState();
  }

  /** Exibe a explicacao complementar quando qualquer resposta de triagem for afirmativa. */
  protected hasContraindication(): boolean {
    return this.contraindicationAnswerFields.some(field =>
      this.form.controls.contraindications.controls[field].value === 'yes'
    );
  }

  protected contraindicationAnswerError(field: Exclude<keyof PatientContraindications, 'details'>): string {
    const control = this.form.controls.contraindications.controls[field];
    return control.touched && control.invalid ? 'Selecione Sim ou Nao.' : '';
  }

  protected contraindicationDetailsError(): string {
    const control = this.form.controls.contraindications.controls.details;
    if (!control.touched || control.valid) return '';
    return control.hasError('required')
      ? 'Descreva a condicao, alergia, medicamento ou tratamento informado.'
      : 'Use no maximo 2000 caracteres.';
  }

  private updateContraindicationDetailsValidation(): void {
    const details = this.form.controls.contraindications.controls.details;
    details.setValidators(this.hasContraindication()
      ? [Validators.required, Validators.maxLength(2000)]
      : [Validators.maxLength(2000)]);
    details.updateValueAndValidity({ emitEvent: false });
  }

  private toFormContraindications(value: PatientContraindications | null | undefined): {
    cosmeticsOrBotanicalAllergy: string;
    sensitiveSkin: string;
    facialSkinSensitizedOrWounded: string;
    usesAcidsOrDermatologicalTreatments: string;
    hasPacemakerOrImplantedDevice: string;
    hasEpilepsyConvulsionsOrHeartProblems: string;
    hasMetalImplantsInTreatmentArea: string;
    hasPhotosensitivityOrLightTriggeredEpilepsy: string;
    usesPhotosensitizingMedication: string;
    hasEyeConditionRequiringLightCare: string;
    hasRosaceaDermatitisPsoriasisOrActiveHerpes: string;
    hadRecentPeelingLaserOrFacialProcedure: string;
    isPregnantOrPossiblyPregnant: string;
    details: string;
  } {
    const answer = (value: boolean | null | undefined): string => value === null || value === undefined ? '' : value ? 'yes' : 'no';
    return {
      cosmeticsOrBotanicalAllergy: answer(value?.cosmeticsOrBotanicalAllergy),
      sensitiveSkin: answer(value?.sensitiveSkin),
      facialSkinSensitizedOrWounded: answer(value?.facialSkinSensitizedOrWounded),
      usesAcidsOrDermatologicalTreatments: answer(value?.usesAcidsOrDermatologicalTreatments),
      hasPacemakerOrImplantedDevice: answer(value?.hasPacemakerOrImplantedDevice),
      hasEpilepsyConvulsionsOrHeartProblems: answer(value?.hasEpilepsyConvulsionsOrHeartProblems),
      hasMetalImplantsInTreatmentArea: answer(value?.hasMetalImplantsInTreatmentArea),
      hasPhotosensitivityOrLightTriggeredEpilepsy: answer(value?.hasPhotosensitivityOrLightTriggeredEpilepsy),
      usesPhotosensitizingMedication: answer(value?.usesPhotosensitizingMedication),
      hasEyeConditionRequiringLightCare: answer(value?.hasEyeConditionRequiringLightCare),
      hasRosaceaDermatitisPsoriasisOrActiveHerpes: answer(value?.hasRosaceaDermatitisPsoriasisOrActiveHerpes),
      hadRecentPeelingLaserOrFacialProcedure: answer(value?.hadRecentPeelingLaserOrFacialProcedure),
      isPregnantOrPossiblyPregnant: answer(value?.isPregnantOrPossiblyPregnant),
      details: value?.details ?? ''
    };
  }

  private toPayloadContraindications(value: ReturnType<PatientIntakeFormComponent['toFormContraindications']>): PatientContraindications {
    const answer = (value: string): boolean | null => value === 'yes' ? true : value === 'no' ? false : null;
    return {
      cosmeticsOrBotanicalAllergy: answer(value.cosmeticsOrBotanicalAllergy),
      sensitiveSkin: answer(value.sensitiveSkin),
      facialSkinSensitizedOrWounded: answer(value.facialSkinSensitizedOrWounded),
      usesAcidsOrDermatologicalTreatments: answer(value.usesAcidsOrDermatologicalTreatments),
      hasPacemakerOrImplantedDevice: answer(value.hasPacemakerOrImplantedDevice),
      hasEpilepsyConvulsionsOrHeartProblems: answer(value.hasEpilepsyConvulsionsOrHeartProblems),
      hasMetalImplantsInTreatmentArea: answer(value.hasMetalImplantsInTreatmentArea),
      hasPhotosensitivityOrLightTriggeredEpilepsy: answer(value.hasPhotosensitivityOrLightTriggeredEpilepsy),
      usesPhotosensitizingMedication: answer(value.usesPhotosensitizingMedication),
      hasEyeConditionRequiringLightCare: answer(value.hasEyeConditionRequiringLightCare),
      hasRosaceaDermatitisPsoriasisOrActiveHerpes: answer(value.hasRosaceaDermatitisPsoriasisOrActiveHerpes),
      hadRecentPeelingLaserOrFacialProcedure: answer(value.hadRecentPeelingLaserOrFacialProcedure),
      isPregnantOrPossiblyPregnant: answer(value.isPregnantOrPossiblyPregnant),
      details: value.details.trim() || null
    };
  }

  private emptyContraindicationsForm(): ReturnType<PatientIntakeFormComponent['toFormContraindications']> {
    return this.toFormContraindications(null);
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
}
