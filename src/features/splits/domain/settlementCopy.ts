export function settlementPaymentCopy({
  iPay,
  name,
  amountLabel,
}: {
  iPay: boolean;
  name: string;
  amountLabel: string;
}) {
  if (iPay) {
    return {
      trigger: `Pagar ${amountLabel}`,
      title: `Pagar a ${name}`,
      description:
        "Escanea el QR en la app de tu banco y avisa cuando hayas pagado.",
    };
  }

  return {
    trigger: "Registrar que te pagó",
    title: `Registrar pago de ${name}`,
    description: `Registra el monto que ${name} ya te pagó.`,
  };
}
