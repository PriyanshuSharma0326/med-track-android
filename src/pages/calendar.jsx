import { useNavigate } from 'react-router-dom';
import Calendar from '../components/calendar';
import { PageHeading } from '../components/ui';

export default function CalendarPage() {
    const navigate = useNavigate();
    return (
        <>
            <PageHeading title="Calendar" description="Choose a date to view its dose schedule." />
            <Calendar large onSelect={() => navigate('/')} />
        </>
    );
}
