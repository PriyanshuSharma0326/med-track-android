import { Navigate, Route, Routes } from 'react-router-dom';
import { TrackerProvider } from './context/tracker-context';
import SharedLayout from './routes/shared-layout';
import Overview from './pages/overview';
import CalendarPage from './pages/calendar';
import { Medicines, Prescriptions, Visits } from './pages/care';
import Journal from './pages/journal';
import Settings from './pages/settings';
import Expenses from './pages/expenses';
import Editors from './components/editors';

export default function App() {
    return (
        <TrackerProvider>
            <Routes>
                <Route path="/" element={<SharedLayout />}>
                    <Route index element={<Overview />} />
                    <Route path="calendar" element={<CalendarPage />} />
                    <Route path="medicines" element={<Medicines />} />
                    <Route path="prescriptions" element={<Prescriptions />} />
                    <Route path="visits" element={<Visits />} />
                    <Route path="journal" element={<Journal />} />
                    <Route path="expenses" element={<Expenses />} />
                    <Route path="settings" element={<Settings />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
            </Routes>
            <Editors />
        </TrackerProvider>
    );
}
