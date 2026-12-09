import {useEffect} from 'react';
import {useNavigate} from 'react-router-dom';
import {SuppliersSection} from '../components/SuppliersSection';
import {useAppContext} from '../context/AppContext';

export function PartnersPage() {
  const {lang, requestQuote} = useAppContext();
  const navigate = useNavigate();

  useEffect(() => {
    document.title =
      lang === 'en'
        ? 'Linked Companies & Partners — Modern Home Finishing'
        : 'ተባባሪ ድርጅቶች እና አጋሮች — ሞደርን ሆም ፊኒሺንግ';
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
