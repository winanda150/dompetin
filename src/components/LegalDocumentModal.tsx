import { Icon } from './Icon';
import { ModalDialog } from './ModalDialog';

export type LegalDocType = 'terms' | 'privacy';

interface LegalSection {
  heading: string;
  body: string;
}

const LEGAL_DOCS: Record<
  LegalDocType,
  {
    title: string;
    subtitle: string;
    icon: 'gavel' | 'privacy_tip';
    sections: LegalSection[];
  }
> = {
  terms: {
    title: 'Syarat & Ketentuan',
    subtitle: 'Dompetin',
    icon: 'gavel',
    sections: [
      {
        heading: '1. Penggunaan Layanan',
        body: 'Dompetin membantu Anda mencatat pemasukan, pengeluaran, anggaran, dan target tabungan pribadi. Anda bertanggung jawab menjaga kerahasiaan akses akun Anda.',
      },
      {
        heading: '2. Keakuratan Catatan Keuangan',
        body: 'Seluruh angka transaksi, kategori, dan anggaran yang dicatat bersumber dari input pengguna. Dompetin tidak memberikan nasihat investasi atau layanan perbankan langsung.',
      },
      {
        heading: '3. Sinkronisasi & Ketersediaan',
        body: 'Data disinkronkan secara aman ke cloud selama perangkat terhubung ke internet. Pemeliharaan sistem berkala dapat dilakukan untuk menjaga keandalan layanan.',
      },
      {
        heading: '4. Pembaruan Ketentuan',
        body: 'Ketentuan layanan ini dapat diperbarui sewaktu-waktu seiring pengembangan fitur Dompetin. Setiap perubahan akan diberitahukan langsung di dalam aplikasi.',
      },
      {
        heading: '5. Kontak Pengembang',
        body: 'Untuk pertanyaan terkait layanan, Anda dapat menghubungi pengembang melalui email winandabekul150@gmail.com.',
      },
    ],
  },
  privacy: {
    title: 'Kebijakan Privasi',
    subtitle: 'Dompetin',
    icon: 'privacy_tip',
    sections: [
      {
        heading: '1. Data yang Kami Simpan',
        body: 'Kami hanya menyimpan informasi profil dasar (nama, email, tanggal lahir) serta catatan transaksi, anggaran, dan target keuangan yang Anda buat di Dompetin.',
      },
      {
        heading: '2. Keamanan & Enkripsi',
        body: 'Seluruh data keuangan Anda dilindungi enkripsi saat transmisi maupun penyimpanan di cloud sehingga hanya dapat diakses oleh akun Anda.',
      },
      {
        heading: '3. Tidak Ada Penjualan Data',
        body: 'Dompetin tidak menjual, menyewakan, atau membagikan data keuangan pribadi Anda kepada pihak ketiga untuk kepentingan iklan.',
      },
      {
        heading: '4. Kendali Penuh & Kontak Pengembang',
        body: 'Anda dapat mengekspor laporan keuangan kapan saja atau menghubungi pengembang melalui winandabekul150@gmail.com untuk permintaan penghapusan data akun secara permanen.',
      },
    ],
  },
};

interface LegalDocumentModalProps {
  type: LegalDocType | null;
  onClose: () => void;
  acceptLabel?: string;
  onAccept?: () => void;
}

export function LegalDocumentModal({
  type,
  onClose,
  acceptLabel = 'Mengerti',
  onAccept,
}: LegalDocumentModalProps) {
  const doc = type ? LEGAL_DOCS[type] : LEGAL_DOCS.terms;

  return (
    <ModalDialog
      open={type !== null}
      onClose={onClose}
      title={doc.title}
      subtitle={doc.subtitle}
      headerIcon={
        <span className="flex h-9 w-9 items-center justify-center rounded-md bg-surface-variant text-primary">
          <Icon name={doc.icon} size={20} />
        </span>
      }
    >
      <div className="flex flex-col gap-2.5 pr-1">
        {doc.sections.map((section) => (
          <div
            key={section.heading}
            className="flex flex-col gap-1 rounded-xl border border-outline-variant/30 bg-surface-container-low p-3"
          >
            <h4 className="font-display text-label-md text-on-surface">
              {section.heading}
            </h4>
            <p className="text-body-sm leading-relaxed text-on-surface-variant">
              {section.body}
            </p>
          </div>
        ))}
      </div>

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
