import { ModalDialog } from './ModalDialog';

export type LegalDocType = 'terms' | 'privacy';

interface LegalDocumentModalProps {
  type: LegalDocType | null;
  onClose: () => void;
  acceptLabel?: string;
  onAccept?: () => void;
}

export function LegalDocumentModal({
  type,
  onClose,
  acceptLabel = 'Tutup',
  onAccept,
}: LegalDocumentModalProps) {
  return (
    <ModalDialog
      open={type !== null}
      onClose={onClose}
      title={type === 'terms' ? 'Syarat & Ketentuan' : 'Kebijakan Privasi'}
      subtitle="Dompetin"
    >
      {type === 'terms' ? (
        <div className="space-y-3 text-body-md text-on-surface-variant">
          <p>
            Dompetin adalah layanan pencatatan keuangan pribadi untuk membantu
            Anda memantau saldo dompet, arus kas, anggaran bulanan, dan target
            tabungan secara real-time.
          </p>
          <p>
            Dengan menggunakan akun Dompetin, Anda bertanggung jawab menjaga
            kerahasiaan kredensial akun dan menggunakan layanan sesuai ketentuan
            penyimpanan data Firebase.
          </p>
        </div>
      ) : (
        <div className="space-y-3 text-body-md text-on-surface-variant">
          <p>
            Dompetin mengumpulkan nama, alamat email, dan data pencatatan
            keuangan pribadi yang Anda masukkan untuk menyinkronkan saldo serta
            anggaran lintas perangkat.
          </p>
          <p>
            Data Anda disimpan secara privat di Firebase Authentication dan
            Cloud Firestore dengan isolasi akses per pengguna dan tidak
            dibagikan ke pihak ketiga.
          </p>
        </div>
      )}
      <div className="mt-5 flex">
        <button
          type="button"
          onClick={() => {
            if (onAccept) {
              onAccept();
            }
            onClose();
          }}
          className="min-h-[44px] w-full rounded-md bg-primary px-4 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container"
        >
          {acceptLabel}
        </button>
      </div>
    </ModalDialog>
  );
}
