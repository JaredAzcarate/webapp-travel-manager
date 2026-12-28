"use client";

import { toDate } from "@/common/utils/timestamp.utils";
import {
  DEFAULT_CARAVAN_PRICING,
} from "@/common/utils/tripPrice.utils";
import { useBuses } from "@/features/buses/hooks/buses.hooks";
import {
  useCreateCaravan,
  useUpdateCaravan,
} from "@/features/caravans/hooks/caravans.hooks";
import {
  CaravanWithId,
  CreateCaravanInput,
  UpdateCaravanInput,
} from "@/features/caravans/models/caravans.model";
import { App, Button, DatePicker, Form, Input, InputNumber, Select, Switch } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { Timestamp } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { Check, Copy, X } from "phosphor-react";
import { useEffect, useState } from "react";

interface FormValues {
  name: string;
  departureAt: Dayjs;
  returnAt: Dayjs;
  formOpenAt: Dayjs;
  formCloseAt: Dayjs;
  preRegistrationEnabled?: boolean;
  preRegistrationOpenAt?: Dayjs;
  preRegistrationCloseAt?: Dayjs;
  busIds?: { busId: string }[];
  adultPrice: number;
  childPrice: number;
}

interface CaravanFormProps {
  mode: "create" | "edit";
  caravanId?: string;
  initialCaravanData?: CaravanWithId;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export const CaravanForm = ({
  mode,
  caravanId,
  initialCaravanData,
  onSuccess,
  onCancel,
}: CaravanFormProps) => {
  const { notification } = App.useApp();
  const router = useRouter();
  const [form] = Form.useForm<FormValues>();
  const { buses, loading: loadingBuses } = useBuses();
  const preRegistrationEnabled = Form.useWatch("preRegistrationEnabled", form);
  const [preRegistrationLink, setPreRegistrationLink] = useState<string | null>(
    null
  );
  const [reservedCaravanId, setReservedCaravanId] = useState<string | null>(null);

  const {
    createCaravan,
    isPending: isCreating,
    isSuccess: created,
    error: createError,
  } = useCreateCaravan();

  const {
    updateCaravan,
    isPending: isUpdating,
    isSuccess: updated,
    error: updateError,
  } = useUpdateCaravan();

  useEffect(() => {
    if (mode === "edit" && initialCaravanData) {
      form.setFieldsValue({
        name: initialCaravanData.name,
        departureAt: toDate(initialCaravanData.departureAt)
          ? dayjs(toDate(initialCaravanData.departureAt))
          : undefined,
        returnAt: toDate(initialCaravanData.returnAt)
          ? dayjs(toDate(initialCaravanData.returnAt))
          : undefined,
        formOpenAt: toDate(initialCaravanData.formOpenAt)
          ? dayjs(toDate(initialCaravanData.formOpenAt))
          : undefined,
        formCloseAt: toDate(initialCaravanData.formCloseAt)
          ? dayjs(toDate(initialCaravanData.formCloseAt))
          : undefined,
        preRegistrationEnabled: initialCaravanData.preRegistrationEnabled ?? false,
        preRegistrationOpenAt: toDate(initialCaravanData.preRegistrationOpenAt)
          ? dayjs(toDate(initialCaravanData.preRegistrationOpenAt))
          : undefined,
        preRegistrationCloseAt: toDate(initialCaravanData.preRegistrationCloseAt)
          ? dayjs(toDate(initialCaravanData.preRegistrationCloseAt))
          : undefined,
        busIds: initialCaravanData.busIds?.map((busId) => ({ busId })) ?? [],
        adultPrice:
          initialCaravanData.pricing?.adultPrice ?? DEFAULT_CARAVAN_PRICING.adultPrice,
        childPrice:
          initialCaravanData.pricing?.childPrice ?? DEFAULT_CARAVAN_PRICING.childPrice,
      });
    }
  }, [mode, initialCaravanData, form]);

  useEffect(() => {
    if (mode !== "edit" || !caravanId || !initialCaravanData?.preRegistrationEnabled) {
      return;
    }

    let cancelled = false;
    const loadLink = async () => {
      try {
        const response = await fetch(
          `/api/caravans/${caravanId}/pre-registration`
        );
        if (!response.ok) {
          return;
        }
        const data = await response.json();
        if (!cancelled && typeof data.path === "string") {
          setPreRegistrationLink(`${window.location.origin}${data.path}`);
        }
      } catch {
        if (!cancelled) {
          setPreRegistrationLink(null);
        }
      }
    };

    void loadLink();
    return () => {
      cancelled = true;
    };
  }, [mode, caravanId, initialCaravanData?.preRegistrationEnabled]);

  const syncPreRegistrationSwitch = async (enabled: boolean) => {
    if (!enabled) {
      if (mode === "edit") {
        setPreRegistrationLink(null);
      }
      if (mode === "edit" && caravanId) {
        try {
          const response = await fetch(
            `/api/caravans/${caravanId}/pre-registration`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ enabled: false }),
            }
          );
          if (!response.ok) {
            throw new Error("disable failed");
          }
        } catch {
          notification.error({
            title: "Erro",
            description: "Não foi possível desativar a pré-inscrição.",
          });
        }
      }
      return;
    }

    try {
      if (mode === "create") {
        if (reservedCaravanId && preRegistrationLink) {
          return;
        }

        const response = await fetch("/api/caravans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reservePreRegistration: true }),
        });
        const data = await response.json();
        if (!response.ok || typeof data.path !== "string" || typeof data.caravanId !== "string") {
          throw new Error("reserve failed");
        }
        setReservedCaravanId(data.caravanId);
        setPreRegistrationLink(`${window.location.origin}${data.path}`);
        return;
      }

      if (mode === "edit" && caravanId) {
        const response = await fetch(
          `/api/caravans/${caravanId}/pre-registration`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ enabled: true }),
          }
        );
        const data = await response.json();
        if (!response.ok || typeof data.path !== "string") {
          throw new Error("enable failed");
        }
        setPreRegistrationLink(`${window.location.origin}${data.path}`);
      }
    } catch {
      notification.error({
        title: "Erro",
        description: "Não foi possível gerar o link de pré-inscrição.",
      });
    }
  };

  useEffect(() => {
    if (mode === "create" && created) {
      notification.success({
        title: "Sucesso",
        description: "A viagem foi criada com sucesso",
      });
      if (onSuccess) {
        onSuccess();
      } else {
        router.push("/admin/caravans");
      }
      form.resetFields();
    }
  }, [mode, created, form, notification, onSuccess, router]);

  useEffect(() => {
    if (mode === "edit" && updated) {
      notification.success({
        title: "Sucesso",
        description: "A viagem foi atualizada com sucesso",
      });
      if (onSuccess) {
        onSuccess();
      } else {
        router.push("/admin/caravans");
      }
    }
  }, [mode, updated, notification, onSuccess, router]);

  useEffect(() => {
    if (mode === "create" && createError) {
      const errorMessage =
        createError instanceof Error
          ? createError.message
          : "Erro desconhecido";
      notification.error({
        title: "Erro",
        description: `Não foi possível criar a viagem: ${errorMessage}`,
      });
    }
  }, [mode, createError, notification]);

  useEffect(() => {
    if (mode === "edit" && updateError) {
      const errorMessage =
        updateError instanceof Error
          ? updateError.message
          : "Erro desconhecido";
      notification.error({
        title: "Erro",
        description: `Não foi possível atualizar a viagem: ${errorMessage}`,
      });
    }
  }, [mode, updateError, notification]);

  const handleSubmit = (values: FormValues) => {
    const convertToTimestamp = (dayjsValue: Dayjs): Timestamp => {
      return Timestamp.fromDate(dayjsValue.toDate());
    };

    const busIdsArray = values.busIds?.map((item) => item.busId) ?? [];
    const formOpenAt = convertToTimestamp(values.formOpenAt);
    const formCloseAt = convertToTimestamp(values.formCloseAt);
    const preRegistrationEnabled = values.preRegistrationEnabled === true;
    const preRegistrationOpenAt =
      preRegistrationEnabled && values.preRegistrationOpenAt
        ? convertToTimestamp(values.preRegistrationOpenAt)
        : undefined;
    const preRegistrationCloseAt =
      preRegistrationEnabled && values.preRegistrationCloseAt
        ? convertToTimestamp(values.preRegistrationCloseAt)
        : undefined;
    const now = Timestamp.now();

    // Calculate isActive based on current time being between formOpenAt and formCloseAt
    const isActive =
      now.toMillis() >= formOpenAt.toMillis() &&
      now.toMillis() <= formCloseAt.toMillis();

    const pricing = {
      adultPrice: values.adultPrice,
      childPrice: values.childPrice,
    };

    if (mode === "create") {
      const input: CreateCaravanInput = {
        name: values.name,
        departureAt: convertToTimestamp(values.departureAt),
        returnAt: convertToTimestamp(values.returnAt),
        formOpenAt,
        formCloseAt,
        preRegistrationEnabled,
        ...(preRegistrationOpenAt ? { preRegistrationOpenAt } : {}),
        ...(preRegistrationCloseAt ? { preRegistrationCloseAt } : {}),
        isActive,
        busIds: busIdsArray,
        pricing,
        financialStatus: "OPEN",
      };
      if (preRegistrationEnabled && !reservedCaravanId) {
        notification.error({
          title: "Erro",
          description: "Não foi possível gerar o link de pré-inscrição.",
        });
        return;
      }
      createCaravan({
        ...input,
        ...(reservedCaravanId ? { id: reservedCaravanId } : {}),
      });
    } else if (mode === "edit" && caravanId) {
      const input: UpdateCaravanInput = {
        name: values.name,
        departureAt: convertToTimestamp(values.departureAt),
        returnAt: convertToTimestamp(values.returnAt),
        formOpenAt,
        formCloseAt,
        preRegistrationEnabled,
        ...(preRegistrationOpenAt ? { preRegistrationOpenAt } : {}),
        ...(preRegistrationCloseAt ? { preRegistrationCloseAt } : {}),
        isActive,
        busIds: busIdsArray,
        pricing,
      };
      updateCaravan(caravanId, input);
    }
  };

  const isPending = mode === "create" ? isCreating : isUpdating;

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={handleSubmit}
      style={{ width: "100%" }}
      initialValues={{
        busIds: [],
        adultPrice: DEFAULT_CARAVAN_PRICING.adultPrice,
        childPrice: DEFAULT_CARAVAN_PRICING.childPrice,
        preRegistrationEnabled: false,
      }}
      onValuesChange={(changedValues, allValues) => {
        if (changedValues.busIds) {
          const currentBusIds = allValues.busIds || [];
          const selectedBusIds = currentBusIds
            .map((item: { busId?: string }) => item?.busId)
            .filter((id): id is string => Boolean(id));
          const duplicates = selectedBusIds.filter(
            (id: string, index: number) => selectedBusIds.indexOf(id) !== index
          );
          if (duplicates.length > 0) {
            form.setFields([
              {
                name: ["busIds"],
                errors: ["Não pode haver buses duplicados"],
              },
            ]);
          } else {
            form.setFields([
              {
                name: ["busIds"],
                errors: undefined,
              },
            ]);
          }
        }
      }}
      className="flex flex-col gap-4"
    >
      <Form.Item
        name="name"
        label="Nome da Viagem"
        rules={[
          { required: true, message: "Por favor, insira o nome da viagem" },
        ]}
      >
        <Input placeholder="Ex: Viagem de Março 2025" />
      </Form.Item>

      <Form.Item
        name="departureAt"
        label="Data e Hora de Partida"
        rules={[
          {
            required: true,
            message: "Por favor, selecione a data e hora de partida",
          },
        ]}
      >
        <DatePicker
          showTime
          format="DD/MM/YYYY HH:mm"
          placeholder="Selecione a data e hora de partida"
          style={{ width: "100%" }}
        />
      </Form.Item>

      <Form.Item
        name="returnAt"
        label="Data e Hora de Retorno"
        rules={[
          {
            required: true,
            message: "Por favor, selecione a data e hora de retorno",
          },
        ]}
      >
        <DatePicker
          showTime
          format="DD/MM/YYYY HH:mm"
          placeholder="Selecione a data e hora de retorno"
          style={{ width: "100%" }}
        />
      </Form.Item>

      <Form.Item
        name="formOpenAt"
        label="Data e Hora de Abertura do Formulário"
        rules={[
          {
            required: true,
            message: "Por favor, selecione a data e hora de abertura",
          },
        ]}
      >
        <DatePicker
          showTime
          format="DD/MM/YYYY HH:mm"
          placeholder="Selecione quando o formulário será aberto"
          style={{ width: "100%" }}
        />
      </Form.Item>

      <Form.Item
        name="formCloseAt"
        label="Data e Hora de Fechamento do Formulário"
        rules={[
          {
            required: true,
            message: "Por favor, selecione a data e hora de fechamento",
          },
        ]}
      >
        <DatePicker
          showTime
          format="DD/MM/YYYY HH:mm"
          placeholder="Selecione quando o formulário será fechado"
          style={{ width: "100%" }}
        />
      </Form.Item>

      <Form.Item
        name="preRegistrationEnabled"
        label="Ativar pré-inscrição"
        valuePropName="checked"
      >
        <Switch onChange={(checked) => void syncPreRegistrationSwitch(checked)} />
      </Form.Item>

      {preRegistrationEnabled ? (
        <>
          <Form.Item
            name="preRegistrationOpenAt"
            label="Data e Hora de Início da Pré-inscrição"
            rules={[
              {
                required: true,
                message: "Por favor, selecione a data e hora de início da pré-inscrição",
              },
            ]}
          >
            <DatePicker
              showTime
              format="DD/MM/YYYY HH:mm"
              placeholder="Selecione quando a pré-inscrição será aberta"
              style={{ width: "100%" }}
            />
          </Form.Item>

          <Form.Item
            name="preRegistrationCloseAt"
            label="Data e Hora de Fim da Pré-inscrição"
            dependencies={["preRegistrationOpenAt", "formOpenAt"]}
            rules={[
              {
                required: true,
                message: "Por favor, selecione a data e hora de fim da pré-inscrição",
              },
              ({ getFieldValue }) => ({
                validator: (_, value: Dayjs | undefined) => {
                  const preOpenAt = getFieldValue("preRegistrationOpenAt") as
                    | Dayjs
                    | undefined;
                  const formOpenAt = getFieldValue("formOpenAt") as
                    | Dayjs
                    | undefined;
                  if (value && preOpenAt && !value.isAfter(preOpenAt)) {
                    return Promise.reject(
                      new Error(
                        "A data de fim da pré-inscrição deve ser posterior à data de início"
                      )
                    );
                  }
                  if (value && formOpenAt && value.isAfter(formOpenAt)) {
                    return Promise.reject(
                      new Error(
                        "A pré-inscrição não pode terminar depois da abertura do formulário público"
                      )
                    );
                  }
                  return Promise.resolve();
                },
              }),
            ]}
          >
            <DatePicker
              showTime
              format="DD/MM/YYYY HH:mm"
              placeholder="Selecione quando a pré-inscrição será fechada"
              style={{ width: "100%" }}
            />
          </Form.Item>

          {preRegistrationLink ? (
            <Form.Item label="Link de pré-inscrição">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input value={preRegistrationLink} readOnly />
                <Button
                  icon={<Copy size={16} />}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(preRegistrationLink);
                      notification.success({
                        title: "Link copiado",
                        description: "O link de pré-inscrição foi copiado.",
                      });
                    } catch {
                      notification.error({
                        title: "Erro",
                        description: "Não foi possível copiar o link.",
                      });
                    }
                  }}
                >
                  Copiar link
                </Button>
              </div>
            </Form.Item>
          ) : null}
        </>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Form.Item
          name="adultPrice"
          label="Preço por adulto (€)"
          rules={[
            { required: true, message: "Por favor, insira o preço por adulto" },
            {
              type: "number",
              min: 0,
              message: "O preço deve ser zero ou superior",
            },
          ]}
        >
          <InputNumber
            min={0}
            step={0.01}
            precision={2}
            className="w-full!"
            suffix="€"
          />
        </Form.Item>

        <Form.Item
          name="childPrice"
          label="Preço por jovem/criança (€)"
          rules={[
            {
              required: true,
              message: "Por favor, insira o preço por jovem/criança",
            },
            {
              type: "number",
              min: 0,
              message: "O preço deve ser zero ou superior",
            },
          ]}
        >
          <InputNumber
            min={0}
            step={0.01}
            precision={2}
            className="w-full!"
            suffix="€"
          />
        </Form.Item>
      </div>

      <Form.Item
        label="Autocarros"
        required
        tooltip="Adicione pelo menos um autocarro à viagem"
      >
        <Form.List name="busIds">
          {(fields, { add, remove }) => (
            <>
              {fields.map(({ key, name, ...restField }) => {
                const currentBusIds = form.getFieldValue("busIds") || [];
                const currentBusId = currentBusIds[name]?.busId;
                const selectedBusIds = currentBusIds
                  .map((item: { busId?: string }, idx: number) =>
                    idx !== name ? item?.busId : undefined
                  )
                  .filter(Boolean);
                const availableBuses = buses.filter(
                  (bus) => !selectedBusIds.includes(bus.id)
                );
                const allBusesForSelect = currentBusId
                  ? [
                    ...buses
                      .filter((bus) => bus.id === currentBusId)
                      .map((bus) => ({
                        label: `${bus.name} (Capacidade: ${bus.capacity})`,
                        value: bus.id,
                      })),
                    ...availableBuses.map((bus) => ({
                      label: `${bus.name} (Capacidade: ${bus.capacity})`,
                      value: bus.id,
                    })),
                  ]
                  : availableBuses.map((bus) => ({
                    label: `${bus.name} (Capacidade: ${bus.capacity})`,
                    value: bus.id,
                  }));

                return (
                  <div
                    key={key}
                    className="mb-4 p-4 border border-gray-200 rounded-lg"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex-1">
                        <Form.Item
                          {...restField}
                          name={[name, "busId"]}
                          label="Autocarro"
                          rules={[
                            {
                              required: true,
                              message: "Por favor, selecione um autocarro",
                            },
                          ]}
                        >
                          <Select
                            placeholder="Selecione um autocarro"
                            loading={loadingBuses}
                            options={allBusesForSelect}
                          />
                        </Form.Item>
                      </div>

                      <div className="flex items-end">
                        <Button
                          type="text"
                          danger
                          onClick={() => remove(name)}
                          disabled={isPending}
                        >
                          Remover
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}

              <Form.Item>
                <Button
                  type="dashed"
                  onClick={() => add()}
                  block
                  disabled={isPending}
                >
                  + Adicionar Autocarro
                </Button>
              </Form.Item>
            </>
          )}
        </Form.List>
      </Form.Item>

      <Form.Item>
        <div className="flex gap-2">
          <Button
            icon={<X size={16} />}
            onClick={() => {
              if (mode === "create" && reservedCaravanId) {
                void fetch(
                  `/api/caravans/${reservedCaravanId}/pre-registration`,
                  { method: "DELETE" }
                );
              }
              if (onCancel) {
                onCancel();
                return;
              }
              router.back();
            }}
          >
            Cancelar
          </Button>
          <Button
            type="primary"
            icon={<Check size={16} />}
            htmlType="submit"
            loading={isPending}
          >
            {isPending
              ? mode === "create"
                ? "A criar..."
                : "A atualizar..."
              : mode === "create"
                ? "Criar"
                : "Atualizar"}
          </Button>
        </div>
      </Form.Item>
    </Form>
  );
};
