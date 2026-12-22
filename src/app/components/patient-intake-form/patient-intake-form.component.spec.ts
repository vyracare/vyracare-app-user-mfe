import { TestBed } from '@angular/core/testing';
import { PatientIntakeFormComponent } from './patient-intake-form.component';
import { PatientIntakePayload } from '../../models/patient-intake.model';
import { of, throwError } from 'rxjs';
import { PatientService } from '../../services/patient.service';

describe('PatientIntakeFormComponent', () => {
  const patientService = { getAddressByPostalCode: jest.fn() };
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PatientIntakeFormComponent],
      providers: [{ provide: PatientService, useValue: patientService }]
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(PatientIntakeFormComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should show the requested contraindication questions in their five treatment groups', () => {
    const component = TestBed.createComponent(PatientIntakeFormComponent).componentInstance;

    expect(component.contraindicationSections.map(section => section.title)).toEqual([
      '1. Alergias e sensibilidades',
      '2. Emoliente com trietanolamina',
      '3. Alta frequência',
      '4. Máscara de LED',
      '5. Histórico dermatológico'
    ]);
    expect(component.contraindicationSections.flatMap(section => section.questions.map(question => question.label))).toEqual([
      '1. Possui alergia a cosméticos, camomila ou extratos vegetais?',
      '2. Sua pele apresenta sensibilidade, irritação ou vermelhidão com facilidade?',
      '3. Possui pele sensibilizada, feridas ou irritações no rosto?',
      '4. Utiliza ácidos ou realiza tratamentos dermatológicos?',
      '5. Possui marca-passo ou dispositivo eletrônico implantado?',
      '6. Possui epilepsia, convulsões ou problemas cardíacos?',
      '7. Possui implantes metálicos na região tratada?',
      '8. Possui fotossensibilidade ou epilepsia desencadeada por luz?',
      '9. Utiliza medicamentos que aumentam a sensibilidade à luz?',
      '10. Possui alguma condição ocular que exige cuidados com exposição à luz?',
      '11. Possui rosácea, dermatite, psoríase ou herpes ativa?',
      '12. Realizou peeling, laser ou outro procedimento facial recentemente?',
      '13. Está grávida ou existe possibilidade de gravidez?'
    ]);
  });

  it('should keep address fields disabled until a postal code is resolved', () => {
    const component = TestBed.createComponent(PatientIntakeFormComponent).componentInstance;

    expect(component.form.controls.addressZip.enabled).toBe(true);
    expect(component.form.controls.addressStreet.disabled).toBe(true);
    expect(component.form.controls.addressNumber.disabled).toBe(true);
    expect(component.form.controls.addressComplement.disabled).toBe(true);
    expect(component.form.controls.addressNeighborhood.disabled).toBe(true);
    expect(component.form.controls.addressCity.disabled).toBe(true);
    expect(component.form.controls.addressState.disabled).toBe(true);
  });

  it('should emit payload when form is valid', () => {
    const fixture = TestBed.createComponent(PatientIntakeFormComponent);
    const component = fixture.componentInstance;

    const formValue = {
      fullName: 'Maria Silva',
      birthDate: '1992-04-18',
      gender: 'Feminino',
      cpf: '123.456.789-00',
      email: 'maria@empresa.com',
      phone: '(11) 99999-9999',
      addressStreet: 'Rua das Flores',
      addressNumber: '123',
      addressComplement: 'Sala 21',
      addressNeighborhood: 'Centro',
      addressCity: 'Sao Paulo',
      addressState: 'SP',
      addressZip: '01000-000',
      emergencyContactName: 'Ana Silva',
      emergencyContactPhone: '(11) 97777-6666',
      mainComplaint: 'Flacidez facial',
      objectives: 'Melhorar firmeza',
      medicalConditions: '',
      allergies: '',
      medications: '',
      previousSurgeries: '',
      aestheticProcedures: '',
      skinType: 'Mista',
      sunExposure: 'Moderada',
      smoking: false,
      alcohol: false,
      pregnantOrBreastfeeding: false,
      cosmeticsOrBotanicalAllergy: 'nao',
      skinSensitivity: 'nao',
      sensitizedFacialSkinOrWounds: 'nao',
      usesAcidsOrDermatologicTreatment: 'nao',
      pacemakerOrImplantedDevice: 'nao',
      epilepsySeizuresOrCardiacIssue: 'nao',
      metalImplantsInTreatmentArea: 'nao',
      photosensitivityOrLightTriggeredEpilepsy: 'nao',
      usesPhotosensitizingMedication: 'nao',
      ocularConditionRequiringLightPrecautions: 'nao',
      activeDermatologicCondition: 'nao',
      recentFacialProcedure: 'nao',
      pregnantOrPossiblePregnancy: 'nao',
      contraindicationDetails: '',
      consent: true,
      notes: ''
    };

    patientService.getAddressByPostalCode.mockReturnValue(of({
      postalCode: '01000000', street: 'Rua das Flores', neighborhood: 'Centro', city: 'Sao Paulo', state: 'SP'
    }));
    component.lookupPostalCode('01000-000');
    component.form.setValue(formValue);

    const emitSpy = jest.spyOn(component.formSubmit, 'emit');
    component.onSubmit();

    expect(emitSpy).toHaveBeenCalledWith({
      ...formValue,
      contraindications: {
        cosmeticsOrBotanicalAllergy: false,
        skinSensitivity: false,
        sensitizedFacialSkinOrWounds: false,
        usesAcidsOrDermatologicTreatment: false,
        pacemakerOrImplantedDevice: false,
        epilepsySeizuresOrCardiacIssue: false,
        metalImplantsInTreatmentArea: false,
        photosensitivityOrLightTriggeredEpilepsy: false,
        usesPhotosensitizingMedication: false,
        ocularConditionRequiringLightPrecautions: false,
        activeDermatologicCondition: false,
        recentFacialProcedure: false,
        pregnantOrPossiblePregnancy: false,
        details: ''
      }
    } as PatientIntakePayload);
  });

  it('should require details when a contraindication answer is yes', () => {
    const component = TestBed.createComponent(PatientIntakeFormComponent).componentInstance;
    patientService.getAddressByPostalCode.mockReturnValue(of({
      postalCode: '01000000', street: 'Rua das Flores', neighborhood: 'Centro', city: 'Sao Paulo', state: 'SP'
    }));
    component.lookupPostalCode('01000-000');
    component.form.setValue({
      fullName: 'Maria Silva', birthDate: '1992-04-18', gender: 'Feminino', cpf: '123.456.789-00',
      email: 'maria@empresa.com', phone: '(11) 99999-9999', addressStreet: 'Rua das Flores', addressNumber: '123',
      addressComplement: '', addressNeighborhood: 'Centro', addressCity: 'Sao Paulo', addressState: 'SP',
      addressZip: '01000-000', emergencyContactName: 'Ana Silva', emergencyContactPhone: '(11) 97777-6666',
      mainComplaint: 'Sensibilidade', objectives: 'Avaliar tratamento', medicalConditions: '', allergies: '',
      medications: '', previousSurgeries: '', aestheticProcedures: '', skinType: 'Mista', sunExposure: 'Moderada',
      smoking: false, alcohol: false, pregnantOrBreastfeeding: false,
      cosmeticsOrBotanicalAllergy: 'sim', skinSensitivity: 'nao', sensitizedFacialSkinOrWounds: 'nao',
      usesAcidsOrDermatologicTreatment: 'nao', pacemakerOrImplantedDevice: 'nao',
      epilepsySeizuresOrCardiacIssue: 'nao', metalImplantsInTreatmentArea: 'nao',
      photosensitivityOrLightTriggeredEpilepsy: 'nao', usesPhotosensitizingMedication: 'nao',
      ocularConditionRequiringLightPrecautions: 'nao', activeDermatologicCondition: 'nao',
      recentFacialProcedure: 'nao', pregnantOrPossiblePregnancy: 'nao', contraindicationDetails: '',
      consent: true, notes: ''
    });
    const emitSpy = jest.spyOn(component.formSubmit, 'emit');

    component.onSubmit();
    expect(emitSpy).not.toHaveBeenCalled();
    expect(component.form.hasError('contraindicationDetailsRequired')).toBe(true);

    component.form.controls.contraindicationDetails.setValue('Alergia a cosmético.');
    component.onSubmit();

    expect(emitSpy).toHaveBeenCalledWith(expect.objectContaining({
      contraindications: expect.objectContaining({ cosmeticsOrBotanicalAllergy: true, details: 'Alergia a cosmético.' })
    }));
  });

  it('should mark controls as touched when form is invalid', () => {
    const fixture = TestBed.createComponent(PatientIntakeFormComponent);
    const component = fixture.componentInstance;

    const emitSpy = jest.spyOn(component.formSubmit, 'emit');
    component.onSubmit();

    expect(emitSpy).not.toHaveBeenCalled();
    expect(component.form.controls.fullName.touched).toBe(true);
    expect(component.form.controls.email.touched).toBe(true);
  });

  it('should reset the form to defaults', () => {
    const fixture = TestBed.createComponent(PatientIntakeFormComponent);
    const component = fixture.componentInstance;

    component.form.setValue({
      fullName: 'Maria Silva',
      birthDate: '1992-04-18',
      gender: 'Feminino',
      cpf: '123.456.789-00',
      email: 'maria@empresa.com',
      phone: '(11) 99999-9999',
      addressStreet: 'Rua das Flores',
      addressNumber: '123',
      addressComplement: 'Sala 21',
      addressNeighborhood: 'Centro',
      addressCity: 'Sao Paulo',
      addressState: 'SP',
      addressZip: '01000-000',
      emergencyContactName: 'Ana Silva',
      emergencyContactPhone: '(11) 97777-6666',
      mainComplaint: 'Flacidez facial',
      objectives: 'Melhorar firmeza',
      medicalConditions: '',
      allergies: '',
      medications: '',
      previousSurgeries: '',
      aestheticProcedures: '',
      skinType: 'Mista',
      sunExposure: 'Moderada',
      smoking: true,
      alcohol: false,
      pregnantOrBreastfeeding: false,
      cosmeticsOrBotanicalAllergy: 'nao',
      skinSensitivity: 'nao',
      sensitizedFacialSkinOrWounds: 'nao',
      usesAcidsOrDermatologicTreatment: 'nao',
      pacemakerOrImplantedDevice: 'nao',
      epilepsySeizuresOrCardiacIssue: 'nao',
      metalImplantsInTreatmentArea: 'nao',
      photosensitivityOrLightTriggeredEpilepsy: 'nao',
      usesPhotosensitizingMedication: 'nao',
      ocularConditionRequiringLightPrecautions: 'nao',
      activeDermatologicCondition: 'nao',
      recentFacialProcedure: 'nao',
      pregnantOrPossiblePregnancy: 'nao',
      contraindicationDetails: '',
      consent: true,
      notes: ''
    });

    component.resetForm();

    expect(component.form.getRawValue()).toEqual({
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
  });

  it('should fill address after postal code lookup', () => {
    patientService.getAddressByPostalCode.mockReturnValue(of({
      postalCode: '01001001', street: 'Praca da Se', neighborhood: 'Se', city: 'Sao Paulo', state: 'SP'
    }));
    const component = TestBed.createComponent(PatientIntakeFormComponent).componentInstance;
    component.lookupPostalCode('01001-001');
    expect(patientService.getAddressByPostalCode).toHaveBeenCalledWith('01001001');
    expect(component.form.controls.addressStreet.value).toBe('Praca da Se');
    expect(component.form.controls.addressNeighborhood.value).toBe('Se');
    expect(component.form.controls.addressCity.value).toBe('Sao Paulo');
    expect(component.form.controls.addressState.value).toBe('SP');
    expect(component.form.controls.addressNumber.value).toBe('');
    expect(component.form.controls.addressStreet.enabled).toBe(true);
    expect(component.form.controls.addressNumber.enabled).toBe(true);
    expect(component.form.controls.addressComplement.enabled).toBe(true);
    expect(component.postalCodeFeedback()).toContain('Correios');
  });

  it('should validate and handle postal code errors', () => {
    const component = TestBed.createComponent(PatientIntakeFormComponent).componentInstance;
    component.lookupPostalCode('123');
    expect(component.form.controls.addressZip.touched).toBe(true);
    expect(component.form.controls.addressStreet.disabled).toBe(true);
    patientService.getAddressByPostalCode.mockReturnValue(throwError(() => ({ status: 404 })));
    component.lookupPostalCode('01001-001');
    expect(component.postalCodeError()).toBe('CEP nao encontrado. Preencha o endereco manualmente.');
    expect(component.form.controls.addressStreet.enabled).toBe(true);
    expect(component.form.controls.addressNumber.enabled).toBe(true);
    expect(component.form.controls.addressState.enabled).toBe(true);
  });

  it('should allow manual address input when the postal code service is unavailable', () => {
    patientService.getAddressByPostalCode.mockReturnValue(throwError(() => ({ status: 503 })));
    const component = TestBed.createComponent(PatientIntakeFormComponent).componentInstance;

    component.lookupPostalCode('01519-000');

    expect(component.postalCodeError()).toContain('Preencha o endereco manualmente.');
    expect(component.form.controls.addressStreet.enabled).toBe(true);
    expect(component.form.controls.addressNeighborhood.enabled).toBe(true);
    expect(component.form.controls.addressCity.enabled).toBe(true);
  });

  it('should apply initial values, restore them and control read-only mode', () => {
    const component = TestBed.createComponent(PatientIntakeFormComponent).componentInstance;
    const initial = {
      ...component.form.getRawValue(),
      fullName: 'Maria Silva',
      cpf: '123',
      addressZip: '01001-001',
      addressStreet: 'Praca da Se',
      addressNeighborhood: 'Se',
      addressCity: 'Sao Paulo',
      addressState: 'SP'
    };
    component.initialValue = initial;
    component.readOnly = true;
    component.ngOnChanges({ initialValue: {} as any, readOnly: {} as any });
    expect(component.form.getRawValue().fullName).toBe('Maria Silva');
    expect(component.form.disabled).toBe(true);

    component.readOnly = false;
    component.ngOnChanges({ readOnly: {} as any });
    expect(component.form.enabled).toBe(true);
    expect(component.form.controls.addressStreet.enabled).toBe(true);
    component.form.patchValue({ fullName: 'Alterado' });
    component.resetForm();
    expect(component.form.getRawValue().fullName).toBe('Maria Silva');
  });

  it('should lock immutable record fields in edit mode', () => {
    const component = TestBed.createComponent(PatientIntakeFormComponent).componentInstance;
    component.initialValue = {
      ...component.form.getRawValue(),
      cpf: '123.456.789-00',
      skinType: 'Mista',
      consent: true,
      notes: 'Nota original',
      addressZip: '01001-001',
      addressStreet: 'Praca da Se',
      addressNeighborhood: 'Se',
      addressCity: 'Sao Paulo',
      addressState: 'SP'
    };
    component.isEditMode = true;

    component.ngOnChanges({ initialValue: {} as any, isEditMode: {} as any });

    expect(component.form.controls.fullName.enabled).toBe(true);
    expect(component.form.controls.cpf.disabled).toBe(true);
    expect(component.form.controls.skinType.disabled).toBe(true);
    expect(component.form.controls.consent.disabled).toBe(true);
    expect(component.form.controls.notes.disabled).toBe(true);
  });
});
