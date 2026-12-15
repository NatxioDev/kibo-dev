/** Textos del botón y la hoja para pagar o registrar un pago recibido. */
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
    };
  }

  return {
    trigger: "Registrar que te pagó",
    title: `${name} te pagó`,
  };
}
