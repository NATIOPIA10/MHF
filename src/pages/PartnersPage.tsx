import {useEffect} from 'react';
import {useNavigate} from 'react-router-dom';
import {SuppliersSection} from '../components/SuppliersSection';
import {useAppContext} from '../context/AppContext';
import {updatePageMeta} from '../utils/formatters';

export function PartnersPage() {
  const {lang, requestQuote} = useAppContext();
  const navigate = useNavigate();

  useEffect(() => {
    updatePageMeta(
      lang === 'en'
        ? 'Linked Companies & Partners — Modern Home Finishing'
        : 'ተባባሪ ድርጅቶች እና አጋሮች — ሞደርን ሆም ፊኒሺንግ',
      lang === 'en'
        ? 'Verified Ethiopian material suppliers, interior finishing partners, and hardware brands working with Modern Home Finishing.'
        : 'ከሞደርን ሆም ፊኒሺንግ ጋር የሚሰሩ የተረጋገጡ የግንባታ ቁሳቁስ አቅራቢዎች እና የስራ አጋሮች።',
    );
  }, [lang]);

  const handleRequestPrice = (tradeLabel: string) => {
    requestQuote({service: tradeLabel});
    navigate('/#contact');
  };

  return (
    <main className="min-h-[calc(100dvh-10rem)] w-full bg-[#FAF9F6]/18 transition-colors duration-300 dark:bg-[#0B0B0A]/70">
      <SuppliersSection lang={lang} onRequestPrice={handleRequestPrice} />
    </main>
  );
}
