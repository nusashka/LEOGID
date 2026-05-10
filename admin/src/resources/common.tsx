import {
  BooleanInput,
  FileInput,
  FileField,
  FormDataConsumer,
  NumberInput,
  ReferenceInput,
  SelectInput,
  TextInput,
  required,
  type Validator,
} from 'react-admin';

interface JsonTextInputProps {
  source: string;
  label: string;
}

export function JsonTextInput(props: JsonTextInputProps) {
  return (
    <TextInput
      {...props}
      multiline
      minRows={4}
      fullWidth
      format={(value) => {
        if (value == null || value === '') {
          return '';
        }
        return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
      }}
      parse={(value) => value}
    />
  );
}

interface StringArrayInputProps {
  source: string;
  label: string;
  validate?: Validator | Validator[];
}

export function StringArrayInput({ source, label, validate }: StringArrayInputProps) {
  return (
    <TextInput
      source={source}
      label={label}
      validate={validate}
      fullWidth
      multiline
      minRows={4}
      helperText="Каждое значение с новой строки"
      format={(value) => (Array.isArray(value) ? value.join('\n') : value || '')}
      parse={(value) =>
        String(value || '')
          .split('\n')
          .map((item) => item.trim())
          .filter(Boolean)
      }
    />
  );
}

export function IconUploadInput({ source = 'icon', label = 'Иконка' }) {
  return (
    <FileInput source={source} label={label} accept={{ 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] }}>
      <FileField source="src" title="title" />
    </FileInput>
  );
}

export function AudioUploadInput() {
  return (
    <FileInput source="audio_file" label="Аудиофайл" accept={{ 'audio/*': ['.mp3', '.wav', '.m4a', '.ogg'] }}>
      <FileField source="src" title="title" />
    </FileInput>
  );
}

export function AgeCategoryInput({ required: isRequired = false } = {}) {
  return (
    <ReferenceInput source="age_category_id" reference="ageCategories">
      <SelectInput optionText="name" label="Возрастная категория" validate={isRequired ? required() : undefined} />
    </ReferenceInput>
  );
}

export function ZooInput({ required: isRequired = false } = {}) {
  return (
    <ReferenceInput source="zoo_id" reference="zoo">
      <SelectInput optionText="name" label="Зоопарк" validate={isRequired ? required() : undefined} />
    </ReferenceInput>
  );
}

export function KindInput({ required: isRequired = false } = {}) {
  return (
    <ReferenceInput source="kind_id" reference="kinds">
      <SelectInput optionText="name" label="Вид" validate={isRequired ? required() : undefined} />
    </ReferenceInput>
  );
}

export function AnimalInput({ required: isRequired = false, disabled = false } = {}) {
  return (
    <ReferenceInput source="animal_id" reference="animals">
      <SelectInput
        optionText="name"
        label="Животное"
        disabled={disabled}
        validate={isRequired ? required() : undefined}
      />
    </ReferenceInput>
  );
}

export function QuestionTypeInput({ required: isRequired = false } = {}) {
  return (
    <ReferenceInput source="question_type_id" reference="questionTypes">
      <SelectInput optionText="name" label="Тип вопроса" validate={isRequired ? required() : undefined} />
    </ReferenceInput>
  );
}

export function ZooAddressInputs() {
  return (
    <>
      <ReferenceInput source="city_id" reference="cities">
        <SelectInput optionText="name" label="Город" validate={required()} />
      </ReferenceInput>
      <ReferenceInput source="street_id" reference="streets">
        <SelectInput optionText="name" label="Улица" validate={required()} />
      </ReferenceInput>
      <ReferenceInput source="house_id" reference="houses">
        <SelectInput optionText="name" label="Дом" validate={required()} />
      </ReferenceInput>
    </>
  );
}

export function ActiveInput() {
  return <BooleanInput source="is_active" label="Активно" defaultValue />;
}

export function OrderInput() {
  return <NumberInput source="order" label="Порядок" min={0} />;
}

export function QuizInput() {
  return (
    <ReferenceInput source="quiz_id" reference="quizzes">
      <SelectInput optionText="title" label="Викторина" validate={required()} />
    </ReferenceInput>
  );
}

export function LockedOnEdit({ children }: { children: React.ReactNode }) {
  return (
    <FormDataConsumer>
      {({ formData }) => (formData?.id ? null : children)}
    </FormDataConsumer>
  );
}
