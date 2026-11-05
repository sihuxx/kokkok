// 결제·송금 확인 화면에서 AI가 읽은 내용을 크게 보여주는 카드
const DEFAULT_TRANSFER_WARNING = '모르는 사람이 시켜서 보내는 돈이라면 멈추고 가족에게 먼저 확인하세요';

export default function PaymentCard({ payment, mock }) {
  if (!payment) return null;
  const isTransfer = payment.kind === '송금';
  const warning = payment.warning || (isTransfer ? DEFAULT_TRANSFER_WARNING : '');

  return (
    <div className={`pay ${isTransfer ? 'pay--transfer' : ''}`} role="note">
      <span className="pay-kind">
        {isTransfer ? '송금 전 확인' : '결제 전 확인'}
        {mock ? ' · 체험 예시' : ''}
      </span>
      {payment.items?.length > 0 && (
        <ul className="pay-items">
          {payment.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
      {payment.recipient && (
        <div className="pay-row">
          <span>받는 분</span>
          <b>{payment.recipient}</b>
        </div>
      )}
      <div className="pay-row">
        <span>{isTransfer ? '보내는 돈' : '결제 금액'}</span>
        <b className="pay-amount">{payment.amount}</b>
      </div>
      {warning && <p className="pay-warn">{warning}</p>}
      <span className="pay-note">AI가 화면에서 읽은 내용이에요. 화면과 같은지 꼭 확인하세요</span>
    </div>
  );
}
