import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { normalizeSearch } from '@/utils/search';

import { type City, fetchCities, firstAccess } from '@/features/auth/api';
import { Card, ScreenShell, Field, PrimaryButton, StatusMessage, TextAction } from '@/components/form';
import { documentChars, documentError, formatDocument, formatPersonName, isValidDocument } from '@/utils/document';
import { formatCep, formatDate, formatPhone, isValidBirthDate, isValidEmail, isValidMobile, onlyDigits } from '@/utils/masks';
import { useDocumentParam } from '@/features/auth/use-document-param';

// O GRP_PRIMEIRO_ACESSO só aceita clientes domiciliados no RS (validação do próprio servidor).
const UF = 'RS';

/** Compara cidades sem acento, espaço, hífen ou apóstrofo: "Xangri-lá" = "XANGRI LA". */
function cityKey(value: string): string {
  return normalizeSearch(value).replace(/[^a-z0-9]/g, '');
}

/** Cadastro de quem ainda não é cliente das Lojas Solar (GRP_PRIMEIRO_ACESSO). */
export function SignUpScreen() {
  // Quem vem do primeiro acesso já informou o e-mail e o celular.
  const params = useLocalSearchParams<{ email?: string; celular?: string }>();
  const [document, setDocument] = useState(useDocumentParam());
  const [name, setName] = useState('');
  const [birth, setBirth] = useState('');
  const [phone, setPhone] = useState(formatPhone(params.celular ?? ''));
  const [email, setEmail] = useState(params.email ?? '');
  const [cep, setCep] = useState('');
  const [address, setAddress] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [cities, setCities] = useState<City[] | null>(null);
  const [citiesAttempt, setCitiesAttempt] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const cityRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    let cancelled = false;
    fetchCities(UF).then((list) => !cancelled && setCities(list));
    return () => {
      cancelled = true;
    };
  }, [citiesAttempt]);

  const cityList = cities;
  const citiesFailed = cityList?.length === 0;
  const search = cityKey(cityQuery);
  // Vale tanto tocar na sugestão quanto digitar o nome completo.
  const city = useMemo(
    () => (search ? (cityList?.find((item) => cityKey(item.name) === search) ?? null) : null),
    [search, cityList],
  );
  const suggestions = useMemo(
    () => (search && cityList && !city ? cityList.filter((item) => cityKey(item.name).startsWith(search)).slice(0, 6) : []),
    [search, cityList, city],
  );

  const errors = {
    document: documentError(document),
    name: name.trim().length > 0 && name.trim().split(/\s+/).length < 2 ? 'Informe o nome completo.' : undefined,
    birth: onlyDigits(birth).length === 8 && !isValidBirthDate(birth) ? 'Revise a data de nascimento.' : undefined,
    phone: onlyDigits(phone).length === 11 && !isValidMobile(phone) ? 'Revise o celular digitado.' : undefined,
    email: email.length > 5 && !isValidEmail(email) ? 'Revise o e-mail digitado.' : undefined,
  };

  // O que ainda impede o envio, na ordem da tela; mostrado junto do botão.
  const pending = [
    !isValidDocument(document) && 'CPF ou CNPJ',
    name.trim().split(/\s+/).length < 2 && 'nome completo',
    !isValidBirthDate(birth) && 'data de nascimento',
    !isValidMobile(phone) && 'celular com DDD',
    !isValidEmail(email) && 'e-mail',
    onlyDigits(cep).length !== 8 && 'CEP',
    address.trim().length < 5 && 'endereço',
    !city && 'cidade',
  ].filter((item) => item !== false);

  const canSubmit = pending.length === 0;

  async function submit() {
    if (!canSubmit || !city || loading) return;
    Keyboard.dismiss();
    setLoading(true);
    setError('');
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = formatPhone(phone);
    const result = await firstAccess({
      cpfcnpj: documentChars(document),
      nomeCliente: name.trim().replace(/\s+/g, ' '),
      enderecoCliente: address.trim(),
      cepCliente: Number(onlyDigits(cep)),
      cidadeCliente: city.name,
      ufCliente: UF,
      celularCliente: normalizedPhone,
      emailCliente: normalizedEmail,
      nascimentoCliente: Number(onlyDigits(birth)),
    });
    setLoading(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    // O cadastro em si não gera login; o último passo (documentos e selfie) é quem
    // encadeia a criação de senha, já que sem logar não dá para enviar as fotos.
    router.replace({
      pathname: '/documentos-cadastro',
      params: { cpfcnpj: documentChars(document), email: normalizedEmail, celular: onlyDigits(normalizedPhone) },
    });
  }

  return (
    <ScreenShell>
      <View className="gap-2 rounded-2xl bg-solar-pale p-4">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-blue">◉  Cadastro</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Seja cliente Lojas Solar</Text>
        <Text className="text-sm leading-6 text-solar-muted">Preencha seus dados. Todos os campos são obrigatórios.</Text>
      </View>

      <Card className="gap-4">
        <Text className="text-base font-bold text-solar-navy">Dados pessoais</Text>
        <Field
          label="CPF ou CNPJ"
          value={document}
          onChangeText={(value) => setDocument(formatDocument(value))}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={18}
          placeholder="000.000.000-00"
          error={errors.document}
        />
        <Field
          label="Nome completo"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          autoComplete="name"
          placeholder="Como está no documento"
          error={errors.name}
        />
        <Field
          label="Data de nascimento"
          value={birth}
          onChangeText={(value) => setBirth(formatDate(value))}
          keyboardType="number-pad"
          maxLength={10}
          placeholder="DD/MM/AAAA"
          error={errors.birth}
        />
      </Card>

      <Card className="gap-4">
        <Text className="text-base font-bold text-solar-navy">Contato</Text>
        <Field
          label="Celular"
          value={phone}
          onChangeText={(value) => setPhone(formatPhone(value))}
          keyboardType="phone-pad"
          autoComplete="tel"
          maxLength={15}
          placeholder="(51) 99999-9999"
          error={errors.phone}
        />
        <Field
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          placeholder="seu@email.com"
          error={errors.email}
        />
      </Card>

      <Card className="gap-4">
        <Text className="text-base font-bold text-solar-navy">Endereço</Text>
        <Text className="text-xs text-solar-muted">O cadastro é só para clientes domiciliados no Rio Grande do Sul.</Text>
        <Field
          label="CEP"
          value={cep}
          onChangeText={(value) => setCep(formatCep(value))}
          keyboardType="number-pad"
          maxLength={9}
          placeholder="00000-000"
        />
        <Field
          label="Endereço"
          value={address}
          onChangeText={setAddress}
          autoComplete="street-address"
          placeholder="Rua, número e complemento"
        />
        <Field label="Estado (UF)" value={UF} editable={false} />
        <Field
          ref={cityRef}
          label="Cidade"
          value={cityQuery}
          onChangeText={setCityQuery}
          autoCorrect={false}
          placeholder="Digite e escolha"
        />
        {!cityList ? (
          <View className="flex-row items-center gap-2">
            <ActivityIndicator size="small" />
            <Text className="text-xs text-solar-muted">Carregando cidades…</Text>
          </View>
        ) : null}
        {suggestions.length > 0 ? (
          <View className="overflow-hidden rounded-xl border border-solar-line">
            {suggestions.map((item) => (
              <Pressable
                key={`${item.ibge}-${item.name}`}
                accessibilityRole="button"
                onPress={() => {
                  setCityQuery(formatPersonName(item.name));
                  cityRef.current?.blur();
                }}
                className="border-b border-solar-line bg-white px-4 py-3 active:bg-solar-pale">
                <Text className="text-sm text-solar-navy">{formatPersonName(item.name)}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {citiesFailed ? (
          <View>
            <Text className="text-xs text-solar-red">Não foi possível carregar as cidades.</Text>
            <TextAction
              label="Tentar novamente"
              onPress={() => {
                setCities(null);
                setCitiesAttempt((attempt) => attempt + 1);
              }}
            />
          </View>
        ) : null}
        {search && cityList && !citiesFailed && !city && suggestions.length === 0 ? (
          <Text className="text-xs text-solar-red">Nenhuma cidade encontrada no RS.</Text>
        ) : null}
      </Card>

      {error ? <StatusMessage message={error} error /> : null}

      {canSubmit ? null : (
        <Text className="text-xs leading-5 text-solar-muted">Para enviar, falta preencher ou revisar: {pending.join(', ')}.</Text>
      )}

      <PrimaryButton label="Enviar cadastro" disabled={!canSubmit} loading={loading} onPress={submit} />

      <View className="items-center">
        <TextAction label="Precisa de ajuda? Fale conosco" onPress={() => router.dismissTo('/contato')} />
      </View>
    </ScreenShell>
  );
}
