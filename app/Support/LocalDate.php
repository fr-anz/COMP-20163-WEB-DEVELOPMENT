<?php

declare(strict_types=1);

namespace App\Support;

use DateTimeImmutable;
use DateTimeZone;

/**
 * Dates in the active language: a PHP date() format read from the catalog
 * (for example date.long = "j F Y"), with month names from date.month.N and
 * date.month_short.N.
 */
final class LocalDate
{
    public static function format(?string $value, string $formatKey, ?string $timezone = null): ?string
    {
        if ($value === null || trim($value) === '') {
            return null;
        }
        $translator = Translator::current();
        $date = new DateTimeImmutable($value);
        if ($timezone !== null) {
            $date = $date->setTimezone(new DateTimeZone($timezone));
        }
        $format = $translator->t($formatKey);
        $month = (int) $date->format('n');
        $out = '';
        for ($i = 0, $length = strlen($format); $i < $length; $i++) {
            $char = $format[$i];
            if ($char === '\\' && $i + 1 < $length) {
                $out .= $format[++$i];
            } elseif ($char === 'F') {
                $out .= $translator->t('date.month.' . $month);
            } elseif ($char === 'M') {
                $out .= $translator->t('date.month_short.' . $month);
            } else {
                $out .= $date->format($char);
            }
        }

        return $out;
    }
}
